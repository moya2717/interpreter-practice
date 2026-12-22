// The phone's own voices read the scripts, and the phone's own microphone records you. Nothing leaves the device.
const Voice = {
  works: 'speechSynthesis' in window, speed: Local.get('speed') || 1,
  best(lang) {
    const all = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(lang));
    const like = lang === 'es' ? [/paulina|m[oó]nica|jorge|juan|google/i, /es.(us|mx)/i] : [/samantha|alex|google us/i, /en.us/i];
    return all.find(v => like[0].test(v.name)) || all.find(v => like[1].test(v.lang)) || all[0];
  },
  missing(lang) { return !this.works || speechSynthesis.getVoices().length > 0 && !this.best(lang); },
  say(text, lang, done = () => {}) {
    if (!this.works) return done();
    speechSynthesis.cancel();
    const u = this.last = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'es' ? 'es-US' : 'en-US'; u.voice = this.best(lang) || null; u.rate = this.speed;
    u.onend = u.onerror = () => this.last === u && done();
    speechSynthesis.speak(u);
  },
  hush() { this.last = null; if (this.works) speechSynthesis.cancel(); },
};
if (Voice.works) speechSynthesis.getVoices(); // iPhones load the list only once asked

const Recorder = {
  works: !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder), url: null, live: false,
  async start() {
    this.clear();
    const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    const rec = this.rec = new MediaRecorder(mic), parts = [];
    rec.ondataavailable = e => parts.push(e.data);
    this.finished = new Promise(ok => rec.onstop = () => {
      mic.getTracks().forEach(t => t.stop());
      this.url = URL.createObjectURL(new Blob(parts, { type: rec.mimeType })); ok();
    });
    rec.start(); this.live = true;
  },
  async stop() { if (!this.live) return; this.live = false; this.rec.stop(); await this.finished; },
  clear() { if (this.url) URL.revokeObjectURL(this.url); this.url = null; },
};
