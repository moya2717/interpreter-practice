// The bar in the games that you play line by line. It's alive: a wave runs through it as your words land, it gets restless when you stall, and it glows after clean lines in a row.
// Only First contact puts a price on silence, because aliens are impatient. That price stays apart from your marks and your progress, and one clean line wins it all back.
const WARN = 5000, SLIP = 8000, AGAIN = 5000, MOST = 3; // milliseconds of silence, and the most one line can cost
const LATE = 2000; // more patience for the keyboard's microphone, because its words can land late
const hasTrust = r => sceneOf(r)?.kind === 'contact' && !r.trial && r.mend == null; // in a Butterfly trial nobody shows you what they think
const trustOf = r => Math.max(Math.min(1, r.level), r.level - (r.waited || 0)); // silence alone never ends the talks

function barOf(r) {
  const decided = ['react', 'ruling'].includes(r.phase);
  if (hasTrust(r)) return meter(SHOWS.contact, trustOf(r), decided ? r.sawTrust : trustOf(r) + (moodOf(r) === 'slipped'));
  if (sceneOf(r)) return r.trial || r.mend != null ? '' : meter(SHOWS.witness, r.level, decided ? r.was : r.level);
  if (isRally(r)) return beads(details(r.now.n, r.lines[r.at]).length, rallySize(scriptOf(r.now.n)));
  if (isDocket(r)) return meter({ meter: 'Clean lines', full: r.lines.length }, r.clean || 0);
  return isSteal(r) ? board(callsSoFar(r), foeOf(r)) : '';
}
// Your keyboard covers the bottom of the screen, so while you answer with its microphone, the bar sits right above the box.
const inBox = r => byKeys() && r.heard && r.phase === 'hear' && !(isSteal(r) && !defending(r));
const onPage = r => inBox(r) ? '' : pulse(r);
function pulse(r) {
  const bar = barOf(r), mood = moodOf(r), text = pulseText(r, mood); return bar && `<div class="pulse ${hasTrust(r) ? 'trust' : ''} ${mood} ${r.streak >= HOT ? 'blaze' : r.streak > 1 ? 'glow' : ''}" data-pulse>${bar}${text ? `<p>${text}</p>` : ''}</div>`;
}
const moodOf = r => r.phase === 'hear' ? Patience.mood : ''; // nobody waits for you once you've answered
function pulseText(r, mood) {
  const who = listener(r);
  if (mood === 'slipped') return 'Losing patience. A clean line wins it back.';
  if (mood) return `${who} waiting for you.`;
  if (r.waited) return 'Still a little impatient.';
  return r.streak > 1 ? `${r.streak} ${isSteal(r) ? 'calls' : 'clean lines'} in a row.` : hasTrust(r) || inBox(r) ? `${who} listening.` : '';
}
function listener(r) {
  const scene = sceneOf(r); if (scene) return inCourt(scene) ? 'The jury is' : `${esc(sideOf(scene, hearer(r), r.lines[r.at]).them)} are`;
  return `${isRally(r) ? playerOf(r.now.n).name : isSteal(r) ? nameOf(foeOf(r)) : 'The judge'} is`;
}
const restlessNote = x => x.restless ? `<p>They got impatient ${x.restless === 1 ? 'once' : `${x.restless} times`}. That’s only part of the game, so it isn’t in your marks.</p>` : '';

const Patience = {
  mood: '', from: 0, touched: 0, slips: 0, last: 0, words: 0, gap: 0, line: null,
  // The last moment we know you were at it, or null when we can't know: only once words have landed in this answer, and never while you record. In the box, a tap counts too, because you may be fixing a word.
  quietSince() {
    if (byKeys()) return S.form.said?.trim() ? this.touched : null;
    const run = Listen.live && Listen.ready && Listen.run; return run?.on && !run.ending && Listen.guesses[0] ? Math.max(run.seen, run.at) : null;
  },
  watch() {
    const r = S.run;
    if (!r || r.phase !== 'hear' || !$('[data-pulse]')) { this.mood = ''; this.line = null; return; }
    if (this.line !== r.lines[r.at]) Object.assign(this, { line: r.lines[r.at], slips: 0, last: 0, words: 0, from: Date.now() });
    if (r.silent && this.slips) return this.forgive(r, this.slips); // the phone never heard this answer
    const since = !document.hidden && r.heard && !Voice.last ? this.quietSince() : null, now = Date.now();
    if (since == null) { this.from = now; return this.feel(''); }
    const words = (byKeys() ? S.form.said : Listen.guesses[0]).trim().split(/\s+/).length, fresh = words - this.words, quiet = now - Math.max(since, this.from), late = byKeys() ? LATE : 0;
    if (this.slips && (fresh > this.gap / 1000 || late && fresh > 2)) this.forgive(r, this.slips); // so many new words at once mean you were speaking, and the phone was slow
    if (fresh) { this.words = words; this.gap = this.last = 0; } else this.gap = quiet;
    if (hasTrust(r) && quiet > SLIP + late + this.slips * AGAIN && this.slips < MOST && trustOf(r) > 1) { this.slips++; this.last++; r.waited = (r.waited || 0) + 1; r.restless = (r.restless || 0) + 1; keep(); return this.feel('slipped', true); }
    this.feel(quiet < WARN + late ? '' : this.slips ? 'slipped' : 'waiting');
    if (fresh > 0) this.wave(fresh);
  },
  // With the keyboard's microphone we can't tell when you stopped speaking, so the silence after your last word was you reading it over, and it costs nothing.
  checked() { if (byKeys() && this.last) this.forgive(S.run, this.last); this.mood = ''; this.line = null; },
  forgive(r, n) { r.waited -= n; r.restless -= n; this.slips -= n; this.last = 0; this.from = Date.now(); keep(); this.feel('', true); },
  feel(mood, anyway) { if (mood === this.mood && !anyway) return; this.mood = mood; const bar = $('[data-pulse]'); if (bar) bar.outerHTML = pulse(S.run); },
  wave(fresh) { const run = $('.run'); run.classList.remove('tick'); run.offsetWidth; run.style.setProperty('--kick', Math.min(1, .3 + fresh / 5)); run.classList.add('tick'); }, // the bar and whoever listens both move with your words
};
for (const at of ['input', 'pointerdown']) document.addEventListener(at, () => Patience.touched = Date.now());
