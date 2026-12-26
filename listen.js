// Turns what you say into text with the phone's own speech recognition, from the tap that starts it to the tap that ends it.
// A phone can stop by itself in a pause, drop what came before it, or start without any sound. So this keeps every stretch it heard,
// starts again until you say you're done, and never says "go ahead" before the phone says the microphone is on. Some starts are slow, and a phone can say it's on and
// hear nothing. Nothing tells those from you thinking, so it only offers to start again, at your tap.
const Listen = {
  Api: window.SpeechRecognition || window.webkitSpeechRecognition, live: false, ready: false, quiet: false, guesses: [], how: {},
  tongue: lang => lang === 'es' ? Local.get('ear') || 'es-US' : 'en-US',

  // changed: it's on, or no words have come yet.
  start(lang, { changed, hear, done, fail, limit = 180000 }, as = this.tongue(lang)) {
    this.drop(); const held = Recorder.free(), line = Voice.letGo();
    const run = this.run = { kept: [], now: [], skip: 0, seen: 0, stops: 0, began: Date.now() }, mine = () => this.run === run;
    this.live = true; this.ready = this.quiet = false; this.guesses = []; this.how = { starts: 0, pauses: 0, on: 0, log: [] };
    const note = what => { if (mine() && this.how.log.length < 24) this.how.log.push(`${what} ${Date.now() - run.began}`); }; note(`tap${held ? ' held' : ''}${line}`);
    const hush = () => { clearTimeout(run.hush); this.quiet = false; if (!run.heard) run.hush = setTimeout(() => { if (!mine() || run.ending) return; note('quiet'); this.quiet = true; changed?.(); }, HUSHED); };
    const finish = problem => {
      if (!mine()) return; const heard = this.guesses; this.how.sec = Math.round((Date.now() - run.began) / 1000); this.cancel();
      heard[0] ? done(heard) : fail(problem || 'no-speech');
    };
    const open = () => { if (!mine() || run.on) return; run.on = true; hush(); if (!this.ready) { this.ready = true; this.how.on = Date.now() - run.began; changed?.(); } }; // the first word is lost if you speak too soon
    const keep = over => { run.kept.push({ now: run.now, skip: run.skip, over }); run.now = []; run.skip = 0; }; // the phone starts its text over, so this stretch is put away. over: it stopped, and can't bring it back
    const again = problem => { // the phone stopped without being asked
      if (!mine()) return; if (run.ending || document.hidden || Date.now() - run.began > limit) return finish(problem);
      run.rec = null;
      run.stops = run.on && Date.now() - run.at > 2000 ? 0 : run.stops + 1; keep(true);
      if (/not-allowed|language|service/.test(problem) || run.stops > 3) return finish(problem || 'silent');
      this.how.pauses++; run.next = setTimeout(prepare, run.stops > 1 ? 500 : 50, !!Voice.last); // while a speech plays, the silence below would cut it off
    };
    const prepare = free => { // never while the last one is still ending, or it can come up without sound
      if (!mine() || run.ending) return; if (this.last && !this.last.over && Date.now() - this.last.cut < 1000) return run.next = setTimeout(prepare, 50, free);
      const go = () => { if (!mine() || run.ending) return; note('clear'); Mic.take(); run.next = setTimeout(begin, Mic.gap); };
      if (Mic.gap && !free) { Mic.ready(); Voice.release().then(go); } else go();
    };
    const begin = () => {
      if (!mine()) return; const r = run.rec = new this.Api(), current = f => e => { if (mine() && run.rec === r) f(e); }; let problem = '';
      run.on = false; run.at = Date.now(); this.how.starts++; note('start'); hush();
      const letGoAgain = () => { run.twice = true; note('too quick'); Mic.ready(); this.halt(r); run.rec = null; run.next = setTimeout(prepare, 50, true); }; // the sound is set back while it's still listening, which is another way to make it let go
      Object.assign(r, { lang: as, continuous: true, interimResults: true, maxAlternatives: 5 });
      r.onaudiostart = current(() => { note('on'); Mic.gap && Date.now() - run.at < QUICK && !run.twice && !Voice.last ? letGoAgain() : open(); }); r.onspeechstart = current(open);
      r.onresult = current(e => {
        open(); const heard = [...e.results].map(x => tidy([...x].map(a => a.transcript), lang)), now = [0, 1, 2, 3, 4].map(n => heard.map(x => x[n] ?? x[0]).join(' ').replace(/\s+/g, ' ').trim());
        const was = loose(run.now[0]), is = loose(now[0]), last = run.kept.at(-1); if (!e.results[e.results.length - 1][0].transcript.trim() || onlyTheEnd(was, is, run.ending)) return note('shorter'); // its last look can be empty, or hold only your last words, and what it had stays
        if (startsOver(was, is, Date.now() - run.seen)) { keep(); this.how.pauses++; } else if (last && !last.over && bringsBack(loose(last.now[0]), was, is)) run.skip = run.kept.pop().skip;
        run.now = now; run.seen = Date.now(); run.settled = e.results[e.results.length - 1].isFinal;
        this.guesses = once(now.map((_, n) => [...run.kept, run].map(g => (g.now[n] ?? g.now[0] ?? '').split(' ').slice(g.skip).join(' ')).filter(Boolean).join(' '))).filter((g, n, all) => g && all.indexOf(g) === n);
        if (!this.guesses[0]) return; if (run.fresh) { run.fresh = false; note('words'); } if (!run.heard) { run.heard = true; clearTimeout(run.hush); this.quiet = false; note('words'); } hear(this.guesses[0]);
      });
      r.onerror = current(e => { note(e.error); if (e.error !== 'no-speech') problem = e.error; setTimeout(current(() => again(problem)), 300); }); // some phones report the end after an error, some don't
      r.onend = () => { r.over = true; current(() => { note('end'); again(problem); })(); };
      try { r.start(); } catch { r.over = true; again('blocked'); }
    };
    prepare();
    this.afresh = () => { if (!mine()) return; note('afresh'); run.kept = []; run.skip = run.now[0]?.split(' ').length || 0; run.fresh = true; this.guesses = []; }; // only what you say from here on counts
    this.stop = () => { if (!mine() || run.ending) return; run.ending = true; note('done'); clearTimeout(run.next); const r = run.rec; if (!r || !run.on) return finish();
      setTimeout(() => { try { r.stop(); } catch {} setTimeout(finish, run.settled ? 1500 : this.guesses[0] ? 4000 : 1500); }, 400); }; // the tail of your last word, and then the phone's last look at it all
  },
  halt(r) { if (r.over) return; this.last = r; r.cut = Date.now(); try { r.abort(); } catch { r.over = true; } }, stop() {}, afresh() {},
  cancel() { if (this.run) { this.drop(); setTimeout(() => this.run || Voice.last || Mic.ready(), 300); } }, // once the microphone is off
  drop() { const run = this.run; this.run = null; this.live = this.ready = this.quiet = false; if (!run) return; clearTimeout(run.next); clearTimeout(run.hush); if (run.rec) this.halt(run.rec); Recorder.free(); },
};

const HUSHED = 3500; // milliseconds without a word before it offers to start again

// Playing a line and listening want the phone's sound set up in two ways. The way WebKit's code reads, an iPhone lets go of the sound only when something plays to its end while it's set up for playing.
// After an answer, or a line cut short, it keeps holding it. On the phone this was made for, listening that came on at once then heard nothing (9 of 9), and listening that took .4 seconds or more
// always heard (6 of 6). So a silence plays to its end before every answer. If the microphone still comes on too quickly, it lets go once more before it says "go ahead".
const Mic = {
  gap: 'audioSession' in navigator ? 150 : 0, // milliseconds between setting the sound up and listening, on phones that need it
  set(type) { if (this.gap) try { navigator.audioSession.type = type; } catch {} },
  take() { this.set('play-and-record'); }, ready() { this.set('auto'); }, // for listening, and for the phone to decide
  // For a line to play, on silent too. Left to itself, the phone can go back to a setup that the silent switch mutes, for one after the keyboard's microphone was on. A recording needs its own setup, and so does listening while a speech plays. Those play on silent as well.
  loud() { this.set(Recorder.live ? 'auto' : Listen.live ? 'play-and-record' : 'playback'); },
};
document.addEventListener('play', () => Mic.loud(), true); // your own recordings, with their own play button
const QUICK = 150; // milliseconds from asking to "on". Faster than this, it's the sound it was still holding

// How many words two texts share, in the same order.
function shared(a, b) {
  const best = Array(b.length + 1).fill(0);
  for (const w of a) { let corner = 0; for (let i = 0; i < b.length; i++) { const above = best[i + 1]; best[i + 1] = w === b[i] ? corner + 1 : Math.max(above, best[i]); corner = above; } }
  return best[b.length];
}
const loose = text => (text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z\d]+/g) || [];
// Some phones send a whole answer twice in a row, so it counts once.
const twice = text => { const w = loose(text), half = w.length / 2; return half > 3 && w.slice(0, half).join() === w.slice(half).join(); };
const once = guesses => twice(guesses[0]) ? guesses.map(g => { const w = g.split(' '); return w.slice(0, Math.ceil(w.length / 2)).join(' '); }) : guesses;
// After a pause the phone may start its text over, without the words before it. They may well start with the same words, so only the length tells.
const startsOver = (was, is, quiet) => was.length > 1 && quiet > 700 && is.length <= was.length * .6;
const onlyTheEnd = (was, is, ending) => is.length <= was.length * .6 && (ending || is.length > 2 && shared(was.slice(-is.length), is) >= is.length * .7);
// And it may bring them back all at once. You saying the same again brings them back a word at a time.
const bringsBack = (kept, was, is) => is.length - was.length >= kept.length * .7 && shared(kept, is) >= kept.length * .7;
