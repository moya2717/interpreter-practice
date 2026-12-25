// Turns what you say into text with the phone's own speech recognition. An iPhone listens through your headphones when they're connected, and a web app can't choose.
const Listen = {
  Api: window.SpeechRecognition || window.webkitSpeechRecognition, live: false, ready: false, guesses: [],
  tongue: lang => lang === 'es' ? Local.get('ear') || 'es-US' : 'en-US',
  start(lang, { ready, hear, done, fail }, as = this.tongue(lang)) {
    this.cancel(); Voice.letGo();
    let problem = '', over = false, settled = true; const r = this.rec = new this.Api();
    const finish = () => { if (over) return; over = true; clearTimeout(this.wait); if (this.rec !== r) return; this.rec = null; this.live = false; this.halt(r); // lets go of the microphone, or the next answer can't start
       this.guesses[0] ? done(this.guesses) : fail(problem || 'no-speech'); };
    const open = () => { clearTimeout(this.wait); if (over || this.ready || this.rec !== r) return; this.ready = true; ready?.(); }; // the first word is lost if you speak before the microphone is on
    this.live = true; this.ready = false; this.guesses = [];
    r.lang = as; r.continuous = r.interimResults = true; r.maxAlternatives = 5;
    r.onstart = () => { clearTimeout(this.wait); this.wait = setTimeout(open, 2500); }; // in case it never says that the sound is on
    r.onaudiostart = open;
    r.onresult = e => {
      if (over) return; open();
      const heard = [...e.results].map(x => tidy([...x].map(a => a.transcript), lang)); settled = e.results[e.results.length - 1].isFinal;
      this.guesses = [0, 1, 2, 3, 4].map(n => heard.map(x => x[n] ?? x[0]).join(' ').replace(/\s+/g, ' ').trim()).filter((g, n, all) => all.indexOf(g) === n); hear(this.guesses[0]);
    };
    r.onerror = e => { problem = e.error; if (problem !== 'no-speech') finish(); };
    r.onend = finish;
    this.stop = () => { try { r.stop(); } catch {} setTimeout(finish, settled ? 1500 : 4000); }; // iPhones don't always report the end, and the last look at your words is the best one
    this.wait = setTimeout(() => { problem = 'silent'; this.halt(r); finish(); }, 6000); // some home screen apps never start and never say so
    try { r.start(); } catch { problem = 'blocked'; finish(); }
  },
  halt(r) { try { r.abort(); } catch {} }, stop() {},
  cancel() { const r = this.rec; this.rec = null; this.live = false; clearTimeout(this.wait); if (r) this.halt(r); },
};
