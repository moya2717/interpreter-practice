// The trust bar at the bottom of First contact. Your marks move it, and a long silence makes it slip, because aliens are impatient.
// What silence costs stays apart from your marks and your progress, and one clean line wins it all back.
const WARN = 5000, SLIP = 8000, AGAIN = 5000, MOST = 3; // milliseconds of silence, and the most one line can cost
const hasTrust = r => sceneOf(r)?.kind === 'contact' && !r.trial; // in a Butterfly trial nobody shows you what they think
const trustOf = r => Math.max(Math.min(1, r.level), r.level - (r.waited || 0)); // silence alone never ends the talks

function trustBar(r) {
  if (!hasTrust(r)) return '';
  const scene = sceneOf(r), { them } = sideOf(scene, lineOf(scene.id, r.lines[r.at]).who === 'Q' ? 'A' : 'Q'), level = trustOf(r), mood = r.phase === 'hear' && Patience.mood;
  return `<div class="trust ${mood || ''}" data-trust>${meter(SHOWS.contact, level, r.phase === 'react' ? r.sawTrust : mood === 'slipped' ? level + 1 : level)}<p>${mood === 'slipped' ? 'Losing patience. A clean line wins it back.' : mood === 'waiting' ? `${esc(them)} are waiting for you.` : r.waited ? 'Still a little impatient.' : `${esc(them)} are listening.`}</p></div>`;
}
const restlessNote = x => x.restless ? `<p>They got impatient ${x.restless === 1 ? 'once' : `${x.restless} times`}. That’s only part of the game, so it isn’t in your marks.</p>` : '';

// How loud it is while you record yourself. It's the only way to be sure that it's really quiet.
const Loudness = {
  rec: null, sure: false, // sure: this microphone has already heard you
  open() {
    this.close(); this.rec = Recorder.rec; this.heard = 0; this.floor = Infinity; this.since = Date.now() + 4000; // time to think before the first word
    try {
      this.sound ||= new (window.AudioContext || window.webkitAudioContext)(); this.sound.resume();
      this.meter = this.sound.createAnalyser(); this.meter.fftSize = 8192; this.wave = new Float32Array(8192);
      this.source = this.sound.createMediaStreamSource(this.rec.stream); this.source.connect(this.meter);
    } catch { this.meter = null; }
  },
  close() { this.source?.disconnect(); this.source = this.meter = this.rec = null; },
  quietSince() { // null when it can't tell: no measurement, no sound at all, a loud room, or a voice it hasn't heard yet
    if (this.rec !== Recorder.rec) this.open();
    if (!this.meter || this.sound.state !== 'running') return null;
    this.meter.getFloatTimeDomainData(this.wave); const loud = Math.sqrt(this.wave.reduce((n, v) => n + v * v, 0) / this.wave.length);
    if (!loud) return null;
    this.floor = Math.min(this.floor, loud);
    if (loud > Math.max(.006, this.floor * 3)) { this.since = Math.max(this.since, Date.now()); if (++this.heard > 2) this.sure = true; }
    return this.sure && this.floor < .03 ? this.since : null;
  },
};

const Patience = {
  mood: '', from: 0, slips: 0, words: 0, line: null,
  // The last moment we know you spoke, or null when we can't know. The phone's speech recognition counts only once it has caught words in this answer.
  quietSince() {
    if (Recorder.live) return Loudness.quietSince();
    const run = Listen.live && Listen.ready && Listen.run; return run?.on && !run.ending && Listen.guesses[0] ? Math.max(run.seen, run.at) : null;
  },
  watch() {
    const r = S.run; if (!Recorder.live && Loudness.rec) Loudness.close();
    if (!r || !hasTrust(r) || r.phase !== 'hear') { this.mood = ''; this.line = null; return; }
    if (this.line !== r.lines[r.at]) Object.assign(this, { line: r.lines[r.at], slips: 0, words: 0, from: Date.now() });
    if (r.silent && this.slips) return this.forgive(r); // the phone never heard this answer
    const since = !document.hidden && r.heard && !Voice.last ? this.quietSince() : null, now = Date.now();
    if (since == null) { this.from = now; return this.feel(''); }
    const words = Recorder.live ? 0 : Listen.guesses[0].split(' ').length, quiet = now - Math.max(since, this.from);
    if (this.slips && words - this.words > this.gap / 1000) return this.forgive(r, words); // so many new words at once mean you were speaking, and the phone was slow
    if (words !== this.words) { this.words = words; this.gap = 0; } else this.gap = quiet;
    if (quiet > SLIP + this.slips * AGAIN && this.slips < MOST && trustOf(r) > 1) { this.slips++; r.waited = (r.waited || 0) + 1; r.restless = (r.restless || 0) + 1; keep(); return this.feel('slipped', true); }
    this.feel(quiet < WARN ? '' : this.slips ? 'slipped' : 'waiting');
  },
  forgive(r, words = 0) { r.waited -= this.slips; r.restless -= this.slips; Object.assign(this, { slips: 0, words, from: Date.now() }); keep(); this.feel('', true); },
  feel(mood, anyway) { if (mood === this.mood && !anyway) return; this.mood = mood; const bar = $('[data-trust]'); if (bar) bar.outerHTML = trustBar(S.run); },
};
setInterval(() => Patience.watch(), 250);
