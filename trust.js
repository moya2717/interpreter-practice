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

const Patience = {
  mood: '', from: 0, slips: 0, words: 0, line: null,
  // The last moment we know you spoke, or null when we can't know: only once the phone has caught words in this answer, and never while you record.
  quietSince() {
    const run = Listen.live && Listen.ready && Listen.run; return run?.on && !run.ending && Listen.guesses[0] ? Math.max(run.seen, run.at) : null;
  },
  watch() {
    const r = S.run;
    if (!r || !hasTrust(r) || r.phase !== 'hear') { this.mood = ''; this.line = null; return; }
    if (this.line !== r.lines[r.at]) Object.assign(this, { line: r.lines[r.at], slips: 0, words: 0, from: Date.now() });
    if (r.silent && this.slips) return this.forgive(r); // the phone never heard this answer
    const since = !document.hidden && r.heard && !Voice.last ? this.quietSince() : null, now = Date.now();
    if (since == null) { this.from = now; return this.feel(''); }
    const words = Listen.guesses[0].split(' ').length, quiet = now - Math.max(since, this.from);
    if (this.slips && words - this.words > this.gap / 1000) return this.forgive(r, words); // so many new words at once mean you were speaking, and the phone was slow
    if (words !== this.words) { this.words = words; this.gap = 0; } else this.gap = quiet;
    if (quiet > SLIP + this.slips * AGAIN && this.slips < MOST && trustOf(r) > 1) { this.slips++; r.waited = (r.waited || 0) + 1; r.restless = (r.restless || 0) + 1; keep(); return this.feel('slipped', true); }
    this.feel(quiet < WARN ? '' : this.slips ? 'slipped' : 'waiting');
  },
  forgive(r, words = 0) { r.waited -= this.slips; r.restless -= this.slips; Object.assign(this, { slips: 0, words, from: Date.now() }); keep(); this.feel('', true); },
  feel(mood, anyway) { if (mood === this.mood && !anyway) return; this.mood = mood; const bar = $('[data-trust]'); if (bar) bar.outerHTML = trustBar(S.run); },
};
setInterval(() => Patience.watch(), 250);
