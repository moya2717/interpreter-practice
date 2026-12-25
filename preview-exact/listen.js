// Turns what you say into text with the phone's own speech recognition, from the tap that starts it to the tap that ends it.
// A phone can stop by itself in a pause, drop what came before it, or start without any sound. So this keeps every stretch it heard,
// starts again until you say you're done, and never says "go ahead" before the phone says the microphone is on. A phone can say that and still hear nothing,
// so when no words come it offers to start again, and keeps listening until you tap.
const Listen = {
  Api: window.SpeechRecognition || window.webkitSpeechRecognition, live: false, ready: false, quiet: false, guesses: [], how: {}, shut: Promise.resolve(),
  tongue: lang => lang === 'es' ? Local.get('ear') || 'es-US' : 'en-US',

  // changed: it's on, or no words have come yet.
  start(lang, { changed, hear, done, fail, limit = 180000 }, as = this.tongue(lang)) {
    this.cancel(); Voice.letGo(); const held = Recorder.free();
    const run = this.run = { kept: [], now: [], seen: 0, stops: 0, began: Date.now() }, mine = () => this.run === run;
    this.live = true; this.ready = this.quiet = false; this.guesses = []; this.how = { starts: 0, pauses: 0, on: 0, session: Mic.state() }; if (held) this.how.held = true;
    const finish = problem => {
      if (!mine()) return; const heard = this.guesses; this.how.sec = Math.round((Date.now() - run.began) / 1000); this.cancel();
      heard[0] ? done(heard) : fail(problem || 'no-speech');
    };
    const open = () => { // the first word is lost if you speak too soon
      if (!mine() || run.on) return; run.on = true; clearTimeout(run.wait);
      if (!this.guesses[0]) { clearTimeout(run.hush); run.hush = setTimeout(hush, HUSHED); }
      if (!this.ready) { this.ready = true; this.how.on = Date.now() - run.began; changed?.(); }
    };
    const hush = () => { // it's on, and not a word has come. A phone gives no sign of whether it's deaf or you're thinking, so this only offers the tap
      if (!mine() || run.ending) return; this.quiet = true; this.how.quiet = Mic.state() || true; changed?.();
    };
    const again = problem => { // the phone stopped without being asked
      if (!mine()) return; if (run.ending || document.hidden || Date.now() - run.began > limit) return finish(problem);
      if (run.rec) this.halt(run.rec); run.rec = null; clearTimeout(run.wait); clearTimeout(run.hush); this.quiet = false;
      run.stops = run.on && Date.now() - run.at > 2000 ? 0 : run.stops + 1; run.kept.push(run.now); run.now = [];
      if (/not-allowed|language|service/.test(problem) || run.stops > (problem === 'silent' ? 1 : 3)) return finish(problem || 'silent');
      this.how.pauses++; from(run.stops > 1 ? 500 : 50);
    };
    const from = ms => this.shut.then(() => { if (mine()) { Mic.take(); run.next = setTimeout(begin, ms); } }); // never while the last one is still ending
    const begin = () => {
      if (!mine()) return; const r = run.rec = new this.Api(), current = f => e => { if (mine() && run.rec === r) f(e); }; let problem = '';
      run.on = false; run.at = Date.now(); this.how.starts++;
      Object.assign(r, { lang: as, continuous: true, interimResults: true, maxAlternatives: 5 });
      r.onaudiostart = current(() => { Local.set('soundstart', true); open(); }); r.onspeechstart = current(open);
      r.onresult = current(e => {
        open(); const heard = [...e.results].map(x => tidy([...x].map(a => a.transcript), lang)), now = [0, 1, 2, 3, 4].map(n => heard.map(x => x[n] ?? x[0]).join(' ').replace(/\s+/g, ' ').trim());
        if (dropped(run.now[0], now[0], Date.now() - run.seen)) { run.kept.push(run.now); this.how.pauses++; } else if (run.kept.at(-1)?.[0] && holdsAll(run.kept.at(-1)[0], now[0])) run.kept.pop();
        run.now = now; run.seen = Date.now(); run.settled = e.results[e.results.length - 1].isFinal;
        this.guesses = now.map((_, n) => [...run.kept, now].map(g => g[n] ?? g[0]).filter(Boolean).join(' ')).filter((g, n, all) => g && all.indexOf(g) === n);
        if (this.guesses[0]) { if (this.how.first === undefined) this.how.first = Date.now() - run.at; clearTimeout(run.hush); this.quiet = false; hear(this.guesses[0]); }
      });
      r.onerror = current(e => { if (e.error !== 'no-speech') problem = e.error; setTimeout(current(() => again(problem)), 300); }); // some phones report the end after an error, some don't
      r.onend = () => { r.over = true; current(() => again(problem))(); };
      run.wait = setTimeout(current(() => { // it never said that sound is coming in. A phone that can say so is deaf now, so start over
        if (!Local.get('soundstart')) return open(); again('silent');
      }), 2500);
      try { r.start(); } catch { r.over = true; again('blocked'); }
    };
    from(Mic.wait);
    this.stop = () => { if (!mine() || run.ending) return; run.ending = true; clearTimeout(run.next); clearTimeout(run.wait); const r = run.rec; if (!r || !run.on) return finish();
      setTimeout(() => { try { r.stop(); } catch {} setTimeout(finish, run.settled ? 1500 : this.guesses[0] ? 4000 : 1500); }, 400); }; // the tail of your last word, and then the phone's last look at it all
  },
  // Ends one stretch, and "shut" waits until the phone says it's over, or a second when it never does. In WebKit's code, one that starts before that can be cut off or left without sound.
  halt(r) { if (r.over) return; this.shut = new Promise(ok => { const late = setTimeout(ok, 1000); r.onend = () => { r.over = true; clearTimeout(late); ok(); }; try { r.abort(); } catch { ok(); } }); },
  stop() {},
  cancel() {
    const run = this.run; this.run = null; this.live = this.ready = this.quiet = false; if (!run) return; [run.next, run.wait, run.hush].forEach(clearTimeout);
    if (run.rec) this.halt(run.rec); this.shut.then(() => this.run || Mic.giveBack()); // the phone's sound changes back only once the microphone is off
  },
};

const HUSHED = 2000; // milliseconds without a word before it offers to start again

// Playing a line and listening want the phone's sound set up in two different ways, and an iPhone doesn't always switch by itself. So say which.
const Mic = {
  wait: 'audioSession' in navigator ? 150 : 0,
  set(type) { try { navigator.audioSession.type = type; } catch {} },
  take() { if (this.wait) this.set('play-and-record'); }, giveBack() { if (this.wait) this.set('auto'); },
  state() { return navigator.audioSession?.state || ''; }, // what the phone says about its sound, for the copy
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
