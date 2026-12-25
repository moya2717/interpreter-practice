// Turns what you say into text with the phone's own speech recognition, from the tap that starts it to the tap that ends it.
// A phone can stop by itself in a pause, drop what came before it, or start without any sound. So this keeps every stretch it heard,
// starts again until you say you're done, and never says "go ahead" before the phone says the microphone is on. Some starts are slow, and a phone can say it's on and
// hear nothing. Nothing tells those from you thinking, so it only offers to start again, at your tap.
const Listen = {
  Api: window.SpeechRecognition || window.webkitSpeechRecognition, live: false, ready: false, quiet: false, guesses: [], how: {},
  tongue: lang => lang === 'es' ? Local.get('ear') || 'es-US' : 'en-US',

  // changed: it's on, or no words have come yet.
  start(lang, { changed, hear, done, fail, limit = 180000 }, as = this.tongue(lang)) {
    this.drop(); Voice.letGo(); const held = Recorder.free(), way = Mic.way(); Mic.take();
    const run = this.run = { kept: [], now: [], seen: 0, stops: 0, began: Date.now() }, mine = () => this.run === run;
    this.live = true; this.ready = this.quiet = false; this.guesses = []; this.how = { starts: 0, pauses: 0, on: 0, log: [] };
    const note = what => { if (mine() && this.how.log.length < 24) this.how.log.push(`${what} ${Date.now() - run.began}`); }; note(`tap${held ? ' held' : ''}`);
    run.hush = setTimeout(() => { if (!mine() || run.ending) return; note('quiet'); this.quiet = true; changed?.(); }, HUSHED);
    const finish = problem => {
      if (!mine()) return; const heard = this.guesses; this.how.sec = Math.round((Date.now() - run.began) / 1000); this.cancel();
      heard[0] ? done(heard) : fail(problem || 'no-speech');
    };
    const open = () => { if (!mine() || run.on) return; run.on = true; if (!this.ready) { this.ready = true; this.how.on = Date.now() - run.began; changed?.(); } }; // the first word is lost if you speak too soon
    const again = problem => { // the phone stopped without being asked
      if (!mine()) return; if (run.ending || document.hidden || Date.now() - run.began > limit) return finish(problem);
      run.rec = null;
      run.stops = run.on && Date.now() - run.at > 2000 ? 0 : run.stops + 1; run.kept.push(run.now); run.now = [];
      if (/not-allowed|language|service/.test(problem) || run.stops > 3) return finish(problem || 'silent');
      this.how.pauses++; run.next = setTimeout(begin, run.stops > 1 ? 500 : 50);
    };
    const begin = () => {
      if (!mine()) return; if (this.last && !this.last.over && Date.now() - this.last.cut < 1000) return run.next = setTimeout(begin, 50); // one that starts while the last is still ending can come up without sound
      const r = run.rec = new this.Api(), current = f => e => { if (mine() && run.rec === r) f(e); }; let problem = '';
      run.on = false; run.at = Date.now(); this.how.starts++; note('start');
      Object.assign(r, { lang: as, continuous: true, interimResults: true, maxAlternatives: 5 });
      r.onaudiostart = current(() => { note('on'); open(); }); r.onspeechstart = current(open);
      r.onresult = current(e => {
        open(); const heard = [...e.results].map(x => tidy([...x].map(a => a.transcript), lang)), now = [0, 1, 2, 3, 4].map(n => heard.map(x => x[n] ?? x[0]).join(' ').replace(/\s+/g, ' ').trim());
        if (dropped(run.now[0], now[0], Date.now() - run.seen)) { run.kept.push(run.now); this.how.pauses++; } else if (run.kept.at(-1)?.[0] && holdsAll(run.kept.at(-1)[0], now[0])) run.kept.pop();
        run.now = now; run.seen = Date.now(); run.settled = e.results[e.results.length - 1].isFinal;
        this.guesses = now.map((_, n) => [...run.kept, now].map(g => g[n] ?? g[0]).filter(Boolean).join(' ')).filter((g, n, all) => g && all.indexOf(g) === n);
        if (!this.guesses[0]) return; if (!run.heard) { run.heard = true; clearTimeout(run.hush); this.quiet = false; note('words'); } hear(this.guesses[0]);
      });
      r.onerror = current(e => { note(e.error); if (e.error !== 'no-speech') problem = e.error; setTimeout(current(() => again(problem)), 300); }); // some phones report the end after an error, some don't
      r.onend = () => { r.over = true; current(() => { note('end'); again(problem); })(); };
      try { r.start(); } catch { r.over = true; again('blocked'); }
    };
    const soon = () => mine() ? run.ending || (run.next = setTimeout(begin, Mic.wait && way.gap)) : this.live || Recorder.free();
    way.open ? Recorder.hold().then(() => { note('open'); soon(); }, soon) : soon(); // your phone hears nothing when listening starts too soon after a sound
    this.stop = () => { if (!mine() || run.ending) return; run.ending = true; note('done'); clearTimeout(run.next); const r = run.rec; if (!r || !run.on) return finish();
      setTimeout(() => { try { r.stop(); } catch {} setTimeout(finish, run.settled ? 1500 : this.guesses[0] ? 4000 : 1500); }, 400); }; // the tail of your last word, and then the phone's last look at it all
  },
  halt(r) { if (r.over) return; this.last = r; r.cut = Date.now(); try { r.abort(); } catch { r.over = true; } }, stop() {},
  cancel() { if (this.run) { this.drop(); setTimeout(() => this.run || Mic.ready(), 300); } }, // once the microphone is off
  drop() { const run = this.run; this.run = null; this.live = this.ready = this.quiet = false; if (!run) return; clearTimeout(run.next); clearTimeout(run.hush); if (run.rec) this.halt(run.rec); Recorder.free(); },
};

const HUSHED = 3500; // milliseconds from your tap without a word before it offers to start again

// Playing a line and listening want the phone's sound set up in two different ways, and an iPhone needs time to switch. On the one this was made for, listening that came
// on within a quarter of a second of the tap never heard a word (8 of 8), and after half a second it always did (4 of 4). These are the ways to get there, and the microphone test picks one.
const TURNS = {
  now: { gap: 150 }, wait: { gap: 900 }, // milliseconds between setting up the sound and listening. Under a second, it still counts as part of your tap
  steady: { gap: 150, steady: true }, // set up for the microphone before the line plays, and left that way
  open: { gap: 150, open: true }, // the microphone opened first, and kept open while it listens
};
const Mic = {
  wait: 'audioSession' in navigator,
  way: () => TURNS[Mic.trying || Local.get('turn')] || TURNS.wait,
  set(type) { if (this.wait) try { navigator.audioSession.type = type; } catch {} },
  take() { this.set('play-and-record'); }, ready() { this.set(this.way().steady ? 'play-and-record' : 'auto'); }, // for listening, and for a line to play
};

// How many words two texts share, in the same order.
function shared(a, b) {
  const best = Array(b.length + 1).fill(0);
  for (const w of a) { let corner = 0; for (let i = 0; i < b.length; i++) { const above = best[i + 1]; best[i + 1] = w === b[i] ? corner + 1 : Math.max(above, best[i]); corner = above; } }
  return best[b.length];
}
const loose = text => (text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z\d]+/g) || [];
// After a pause the phone may start its text over, without the words before it.
function dropped(before, now, quiet) { const a = loose(before), b = loose(now); return a.length > 1 && quiet > 700 && b.length <= a.length * .6 && shared(a, b) < b.length * .7; }
const holdsAll = (before, now) => { const a = loose(before); return shared(a, loose(now)) >= a.length * .7; };
