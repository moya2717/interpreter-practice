// The phone's own voices read the scripts, and the phone's own microphone records you. Nothing leaves the device.
const Voice = {
  works: 'speechSynthesis' in window, speed: Local.get('speed') || 1,
  best(lang) {
    const all = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(lang));
    const like = lang === 'es' ? [/paulina|m[oó]nica|jorge|juan|google/i, /es.(us|mx)/i] : [/samantha|alex|google us/i, /en.us/i];
    return all.find(v => like[0].test(v.name)) || all.find(v => like[1].test(v.lang)) || all[0];
  },
  missing(lang) { return !this.works || speechSynthesis.getVoices().length > 0 && !this.best(lang); },
  // The button that asked stays lit while the voice is really speaking.
  say(text, lang, el) {
    if (!this.works) return this.failed();
    const busy = speechSynthesis.speaking || speechSynthesis.pending;
    this.hush();
    const speak = (voice, second) => {
      const u = this.last = new SpeechSynthesisUtterance(text), mine = f => () => { if (this.last === u) f(); };
      u.lang = voice?.lang.replace('_', '-') || (lang === 'es' ? 'es-US' : 'en-US'); u.rate = this.speed;
      if (voice) u.voice = voice;
      const again = mine(() => { this.hush(); second ? this.failed() : this.wait = setTimeout(() => speak(null, true), 100); });
      u.onstart = mine(() => { clearTimeout(this.wait); (this.lit = el)?.classList.add('speaking'); });
      u.onend = mine(() => this.hush());
      u.onerror = again; // a voice that is listed but won't speak gives way to the phone's default
      this.wait = setTimeout(again, 3000);
      speechSynthesis.resume(); speechSynthesis.speak(u); // an iPhone can leave speech paused after the app was in the background
    };
    // iPhones drop a line spoken right after a cancel, so cancel only when needed and then leave a gap.
    const voice = this.best(lang);
    busy ? this.wait = setTimeout(() => speak(voice), 100) : speak(voice);
  },
  hush() {
    this.last = null; clearTimeout(this.wait); this.lit?.classList.remove('speaking'); this.lit = null;
    if (this.works && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
  },
  failed() {},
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
