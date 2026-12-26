// Recordings read the terms and scripts, because an iPhone plays those even on silent. The phone's own voices do the rest,
// or everything if you prefer them. The phone's own microphone records you, and nothing leaves the device.
const Voice = {
  clips: {}, player: new Audio(), recorded: Local.get('voice') !== 'phone',
  state: 'loading', loaded() {},
  async load() {
    try { this.clips = await (await fetch('say.json')).json(); this.state = 'ready'; } catch { this.state = 'failed'; }
    this.loaded();
  },
  works: 'speechSynthesis' in window, speed: Local.get('speed') || 1,
  best(lang) {
    const all = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(lang));
    const like = lang === 'es' ? [/paulina|m[oó]nica|jorge|juan|google/i, /es.(us|mx)/i] : [/samantha|alex|google us/i, /en.us/i];
    return all.find(v => like[0].test(v.name)) || all.find(v => like[1].test(v.lang)) || all[0];
  },
  missing(lang) { return !this.works || speechSynthesis.getVoices().length > 0 && !this.best(lang); },
  // The button that asked stays lit while the voice is really speaking.
  say(text, lang, el) {
    const clip = this.recorded && this.clips[`${lang}:${text}`];
    clip ? this.play(clip, el, () => this.instead(text, lang, el)) : this.speak(text, lang, el);
  },
  play(clip, el, otherwise) {
    this.start(new Blob([Uint8Array.from(atob(clip), c => c.charCodeAt(0))], { type: 'audio/mpeg' }), this.speed, { begun: () => this.light(el), otherwise });
  },
  start(blob, speed, { begun, ended, otherwise, deep }) {
    this.hush(); Mic.loud();
    const p = this.player, mine = this.last = {};
    URL.revokeObjectURL(p.src);
    p.src = URL.createObjectURL(blob);
    p.defaultPlaybackRate = p.playbackRate = speed;
    p.preservesPitch = p.webkitPreservesPitch = !deep; // a character's voice gets lower or higher with its speed
    p.onended = () => { if (this.last === mine) { this.hush(); ended?.(); } };
    // An iPhone can refuse a sound while a microphone is still letting go, so ask again for two seconds before giving up.
    const begin = tries => p.play().then(() => this.last === mine && begun?.(), () => this.last === mine && (tries ? this.wait = setTimeout(() => begin(tries - 1), 400) : otherwise()));
    begin(5);
  },
  instead(text, lang, el) { this.speak(text, lang, el); say('The recording wouldn’t start, so your phone’s own voice is reading. Silent mode mutes that voice.'); },
  speak(text, lang, el) {
    if (!this.works) return this.failed();
    const busy = speechSynthesis.speaking || speechSynthesis.pending;
    this.hush(); Mic.ready();
    const speak = (voice, second) => {
      const u = this.last = new SpeechSynthesisUtterance(text), mine = f => () => { if (this.last === u) f(); };
      u.lang = voice?.lang.replace('_', '-') || (lang === 'es' ? 'es-US' : 'en-US'); u.rate = this.speed;
      if (voice) u.voice = voice;
      const again = mine(() => { this.hush(); second ? this.failed() : this.wait = setTimeout(() => speak(null, true), 100); });
      u.onstart = mine(() => { clearTimeout(this.wait); this.light(el); });
      u.onend = mine(() => this.hush());
      u.onerror = again; // a voice that is listed but won't speak gives way to the phone's default
      this.wait = setTimeout(again, 3000);
      speechSynthesis.resume(); speechSynthesis.speak(u); // an iPhone can leave speech paused after the app was in the background
    };
    // iPhones drop a line spoken right after a cancel, so cancel only when needed and then leave a gap.
    const voice = this.best(lang);
    busy ? this.wait = setTimeout(() => speak(voice), 100) : speak(voice);
  },
  light(el) { (this.lit = el)?.classList.add('speaking'); },
  hush() {
    this.last = null; clearTimeout(this.wait); this.player.pause(); this.lit?.classList.remove('speaking'); this.lit = null;
    if (this.works && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
  },
  // An iPhone won't listen while a recording still holds the sound, so give it back first. Says whether a line was over, or cut short.
  letGo() { const p = this.player, line = !p.src ? '' : p.ended ? ' line over' : ' line cut'; this.hush(); URL.revokeObjectURL(p.src); p.removeAttribute('src'); p.load(); return line; },
  // And it gives it back only when something of a second or more plays to its end. A silence will do, at twice the speed.
  release() {
    this.hush(); const p = this.player, mine = this.last = {}; p.src = URL.createObjectURL(wav(new Float32Array(8000), 8000)); p.defaultPlaybackRate = p.playbackRate = 2;
    return new Promise(ok => { p.onended = ok; p.play().catch(ok); setTimeout(ok, 1500); }).then(() => { if (this.last === mine) this.letGo(); });
  },
  failed() {},
};
Voice.load();

const BYTES = 5000; // the recordings hold this many bytes a second, as in voice.py

// One long recording per game, fetched the first time you open it. Its lines go out as slices, back to back as one sound, so the phone has no gap to stop in.
const tape = file => ({
  sound: null, state: '',
  async load() {
    if (this.sound || this.state === 'loading') return;
    this.state = 'loading';
    try { const got = await fetch(file); if (!got.ok) throw got.status; this.sound = await got.arrayBuffer(); this.state = 'ready'; } catch { this.state = 'failed'; }
    if (['intro', 'meet', 'ready', 'setup', 'marks', 'card', 'part'].includes(S.run?.phase)) draw();
  },
  play(cuts, speed, more, before = []) { Voice.start(new Blob([...before, ...cuts.map(([from, to]) => this.sound.slice(from, to))], { type: 'audio/mpeg' }), speed, more); },
});
if (Voice.works) speechSynthesis.getVoices(); // iPhones load the list only once asked

// Numbers from -1 to 1 as a sound that plays.
function wav(part, rate) {
  const out = new DataView(new ArrayBuffer(44 + part.length * 2)), text = (at, s) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); out.setUint32(4, 36 + part.length * 2, true); text(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); text(36, 'data'); out.setUint32(40, part.length * 2, true);
  part.forEach((v, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new Blob([out], { type: 'audio/wav' });
}

const Recorder = {
  works: !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder), url: null, blob: null, heard: null, check: null, live: false, piece: null, // piece: who else gets the sound, a few seconds at a time
  async start(how, id) {
    this.clear(); this.how = how; this.piece = null;
    Mic.ready(); this.stream = await navigator.mediaDevices.getUserMedia({ audio: id ? { deviceId: { exact: id } } : true }); this.measure(this.stream); this.take(); this.live = true;
  },
  // Left to itself, an iPhone records with the microphone of your Bluetooth headphones, which sounds like a phone call and makes the speaker sound like one too. So this takes the phone's own,
  // or the one you picked. The phone names its microphones only once one is open. If the other one won't open, the first one stays.
  mics: [],
  async startBest(name) {
    await this.start(); try { this.mics = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.label); } catch { this.mics = []; }
    const best = this.mics.find(m => m.label === name) || this.mics.find(m => /iphone|ipad/i.test(m.label)); if (!best || best.label === this.mic.label) return;
    this.free(); try { await this.start(undefined, best.deviceId); } catch { await this.start(); }
  },
  take() { // one recording, on the microphone that's already open
    const rec = this.rec = new MediaRecorder(this.stream, this.how), parts = [], { piece } = this;
    rec.ondataavailable = e => { parts.push(e.data); piece?.(e.data); };
    this.finished = new Promise(ok => rec.onstop = () => ok(new Blob(parts, { type: rec.mimeType })));
    rec.onstart = () => this.began = performance.now();
    rec.start(...(piece ? [PIECE] : [])); this.began = performance.now();
  },
  end() { if (this.rec.state !== 'inactive') this.rec.stop(); return this.finished; }, // a call can have ended it already
  async stop() {
    if (!this.live) return this.free(); const { rec } = this, done = this.end(); this.live = false; const blob = await done; if (this.rec !== rec) return; this.blob = blob; this.free(); this.url = URL.createObjectURL(this.blob);
  },
  // Lets go of the microphone, even one that a failed start left open. Says whether it was.
  free() {
    const open = this.stream?.getTracks().filter(t => t.readyState === 'live') || []; this.live = false; open.forEach(t => t.stop());
    if (this.room && this.room.state !== 'closed') this.room.close(); return open.length > 0;
  },
  turn() { const done = this.end(); try { this.take(); } catch { this.live = false; } return done; }, // hands over this recording and goes on with the next
  // How loud the microphone is right now, from 0 to 1, or null where the phone won't say. "sound" is when it last heard any: 0 for never, null for can't tell.
  measure(mic) {
    this.mic = mic.getAudioTracks()[0]; this.sound = this.room = null;
    try { const room = new (window.AudioContext || window.webkitAudioContext)(); this.ear = room.createAnalyser(); room.createMediaStreamSource(mic).connect(this.ear); room.resume(); this.room = room; } catch {}
  },
  open() { return this.mic.readyState === 'live' && !this.mic.muted && this.rec.state === 'recording'; },
  level() {
    if (this.room?.state !== 'running') return null;
    const wave = new Float32Array(this.ear.fftSize); this.ear.getFloatTimeDomainData(wave);
    const loud = 10 * Math.log10(wave.reduce((sum, v) => sum + v * v, 0) / wave.length + 1e-9); this.sound = loud > LOUD ? Date.now() : this.sound || 0;
    return Math.max(0, Math.min(1, (loud + 60) / 50));
  },
  // Read as numbers, so any second of it can be measured or played back exactly.
  async read() { return this.heard ||= await new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 16000).decodeAudioData(await this.blob.arrayBuffer()); },
  cut(from, to) { const rate = this.heard.sampleRate; return wav(this.heard.getChannelData(0).subarray(Math.max(0, from * rate | 0), Math.max(1, to * rate | 0)), rate); }, // a stretch of it as its own small sound
  hear(from, to, more) { Voice.start(this.cut(from, to), 1, { otherwise: () => say('It didn’t play. Tap once more.'), ...more }); },
  // Keeps only the last part, so listening back starts where you started speaking. If the phone can't read it, all of it stays.
  async keepLast(sec) {
    try { const { sampleRate, length } = await this.read(), all = length / sampleRate; if (all <= sec) return; const end = this.cut(all - sec, all); URL.revokeObjectURL(this.url); this.url = URL.createObjectURL(this.blob = end); this.heard = null; } catch {}
  },
  drop() { this.free(); this.clear(); this.rec = null; }, // you closed the round, so what it has so far goes too
  clear() { if (this.url) URL.revokeObjectURL(this.url); this.url = this.blob = this.heard = this.check = null; },
};
