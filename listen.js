// Turns what you say into text with the phone's own speech recognition.
const Listen = {
  Api: window.SpeechRecognition || window.webkitSpeechRecognition, live: false, text: '',
  start(lang, { hear, done, fail }) {
    this.cancel(); Voice.letGo();
    let problem = '', over = false; const r = this.rec = new this.Api();
    const finish = () => { if (over) return; over = true; clearTimeout(this.wait); if (this.rec !== r) return; this.rec = null; this.live = false; this.halt(r); // lets go of the microphone, or the next answer can't start
       this.text ? done(this.text) : fail(problem || 'no-speech'); };
    this.finish = finish; this.live = true; this.text = '';
    r.lang = lang === 'es' ? 'es-US' : 'en-US'; r.continuous = r.interimResults = true;
    r.onstart = () => clearTimeout(this.wait);
    r.onresult = e => { if (!over) hear(this.text = [...e.results].map(x => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim()); };
    r.onerror = e => { problem = e.error; if (problem !== 'no-speech') finish(); };
    r.onend = finish;
    this.wait = setTimeout(() => { problem = 'silent'; this.halt(r); finish(); }, 6000); // some home screen apps never start and never say so
    try { r.start(); } catch { problem = 'blocked'; finish(); }
  },
  halt(r) { try { r.abort(); } catch {} },
  stop() { try { this.rec?.stop(); } catch {} setTimeout(this.finish, 1500); }, // iPhones don't always report the end
  cancel() { const r = this.rec; this.rec = null; this.live = false; clearTimeout(this.wait); if (r) this.halt(r); },
};
