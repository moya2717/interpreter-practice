// Turns what you say into text with the phone's own speech recognition, from the tap that starts it to the tap that ends it.
// A phone can stop by itself in a pause, drop what came before it, or start without any sound. So this keeps every stretch it heard,
// starts again until you say you're done, and never says "go ahead" before the microphone is really on.
const Listen = {
  Api: window.SpeechRecognition || window.webkitSpeechRecognition, live: false, ready: false, guesses: [], how: {},
  tongue: lang => lang === 'es' ? Local.get('ear') || 'es-US' : 'en-US',

  start(lang, { ready, hear, done, fail, limit = 180000 }, as = this.tongue(lang)) {
    this.cancel(); Voice.letGo(); Mic.take();
    const run = this.run = { kept: [], now: [], seen: 0, stops: 0, began: Date.now() }, mine = () => this.run === run;
    this.live = true; this.ready = false; this.guesses = []; this.how = { starts: 0, pauses: 0, on: 0 };
    const finish = problem => {
      if (!mine()) return; const heard = this.guesses; this.how.sec = Math.round((Date.now() - run.began) / 1000); this.cancel();
      heard[0] ? done(heard) : fail(problem || 'no-speech');
    };
    const open = () => { if (!mine() || run.on) return; run.on = true; clearTimeout(run.wait); if (!this.ready) { this.ready = true; this.how.on = Date.now() - run.began; ready?.(); } }; // the first word is lost if you speak too soon
    const again = problem => { // the phone stopped without being asked
      if (!mine()) return; if (run.ending || document.hidden || Date.now() - run.began > limit) return finish(problem);
      run.rec = null;
      run.stops = run.on && Date.now() - run.at > 2000 ? 0 : run.stops + 1; run.kept.push(run.now); run.now = [];
      if (/not-allowed|language|service/.test(problem) || run.stops > 3) return finish(problem || 'silent');
      this.how.pauses++; run.next = setTimeout(begin, run.stops > 1 ? 500 : 50);
    };
    const begin = () => {
      if (!mine()) return; const r = run.rec = new this.Api(), current = f => e => { if (mine() && run.rec === r) f(e); }; let problem = '';
      run.on = false; run.at = Date.now(); this.how.starts++;
      Object.assign(r, { lang: as, continuous: true, interimResults: true, maxAlternatives: 5 });
      r.onaudiostart = current(() => { Local.set('soundstart', true); open(); }); r.onspeechstart = current(open);
      r.onresult = current(e => {
        open(); const heard = [...e.results].map(x => tidy([...x].map(a => a.transcript), lang)), now = [0, 1, 2, 3, 4].map(n => heard.map(x => x[n] ?? x[0]).join(' ').replace(/\s+/g, ' ').trim());
        if (dropped(run.now[0], now[0], Date.now() - run.seen)) { run.kept.push(run.now); this.how.pauses++; } else if (run.kept.at(-1)?.[0] && holdsAll(run.kept.at(-1)[0], now[0])) run.kept.pop();
        run.now = now; run.seen = Date.now(); run.settled = e.results[e.results.length - 1].isFinal;
        this.guesses = now.map((_, n) => [...run.kept, now].map(g => g[n] ?? g[0]).filter(Boolean).join(' ')).filter((g, n, all) => g && all.indexOf(g) === n); if (this.guesses[0]) hear(this.guesses[0]);
      });
      r.onerror = current(e => { if (e.error !== 'no-speech') problem = e.error; setTimeout(current(() => again(problem)), 300); }); // some phones report the end after an error, some don't
      r.onend = current(() => again(problem));
      run.wait = setTimeout(current(() => { // it never said that sound is coming in. A phone that can say so is deaf now, so start over
        if (!Local.get('soundstart')) return open(); this.halt(r); again('silent');
      }), 2500);
      try { r.start(); } catch { again('blocked'); }
    };
    run.next = setTimeout(begin, Mic.wait);
    this.stop = () => { if (!mine() || run.ending) return; run.ending = true; clearTimeout(run.next); clearTimeout(run.wait); const r = run.rec; if (!r || !run.on) return finish();
      setTimeout(() => { try { r.stop(); } catch {} setTimeout(finish, run.settled ? 1500 : 4000); }, 400); }; // the tail of your last word, and then the phone's last look at it all
  },
  // Nothing has come through although the microphone says it's on.
  deaf() { return this.live && this.ready && !this.guesses[0]; },
  halt(r) { try { r.abort(); } catch {} }, stop() {},
  cancel() { const run = this.run; this.run = null; this.live = this.ready = false; if (!run) return; clearTimeout(run.next); clearTimeout(run.wait); if (run.rec) this.halt(run.rec); Mic.giveBack(); },
};

// Playing a line and listening want the phone's sound set up in two different ways, and an iPhone doesn't always switch by itself. So say which.
const Mic = {
  wait: 'audioSession' in navigator ? 150 : 0,
  set(type) { try { navigator.audioSession.type = type; } catch {} },
  take() { if (this.wait) this.set('play-and-record'); }, giveBack() { if (this.wait) this.set('auto'); },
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
