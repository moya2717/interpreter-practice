// A whole mock oral exam, in the real one's order and time: two documents, a witness, a speech to the jury. Then you mark it while hearing yourself.
// The recorder is on throughout. Every line starts at your tap, which stands in for the proctor, and no clock shows, because the exam room allows none.
const PARTS_OF_EXAM = [
  { name: 'Sight, into Spanish', min: 6, head: 'Read a document in English, aloud in Spanish.', act: 'Open the document' },
  { name: 'Sight, into English', min: 6, head: 'Now one in Spanish, aloud in English.', act: 'Open the document' },
  { name: 'Consecutive', min: 22, head: 'Interpret for the lawyers and the witness.', act: 'Play the first line' },
  { name: 'Simultaneous', min: 7, head: 'Interpret a speech to the jury as you hear it.', act: 'Start the speaker' },
];
const [CONS, SIM] = [2, 3], TO_READ = 2 * 60, REPEATS = 2, TAIL = 10; // the last is the seconds you get to finish once the speaker is done
const examOf = r => EXAMS.find(e => e.id === r.exam), partNow = r => examOf(r).parts[r.part], sounds = {}, soundOf = r => sounds[r.exam] ||= tape(examOf(r).file);
const sittings = all => byTime(all).filter(d => d.type === 'exam' && EXAMS.some(e => e.id === d.exam)), results = all => sittings(all).filter(d => d.scores);
const unfinished = r => r.kind === 'exam' && r.phase === 'mark' ? r : null;
const takeKey = (part, i) => `${part}-${part === CONS ? i : 0}`, lineKey = (r, i) => `${r.part}-${i}`;

function nextExam(all) { // the first one you haven't seen, or else the one from longest ago
  const seen = sittings(all).map(d => d.exam); return EXAMS.find(e => !seen.includes(e.id)) || [...EXAMS].sort((a, b) => seen.lastIndexOf(a.id) - seen.lastIndexOf(b.id))[0];
}
function openExam() { go({ run: { kind: 'exam', i: null, day: iso(), sec: 0, results: [], exam: nextExam(docs()).id, part: 0, phase: 'ready', missed: {}, used: [], reached: [] } }); soundOf(S.run).load(); draw(); }
async function examMic() { try { await Recorder.start({ audioBitsPerSecond: 32000 }); } catch { S.run.noMic = true; say('Your phone didn’t let this app use the microphone.'); } Awake.hold(); draw(); }
function beginExam() { Takes.clear(); go({ run: { ...S.run, phase: 'part' }, exam: null }); }

/* A part, from its first tap to its end ------------------------------------- */

const lasts = r => r.part === SIM ? (partNow(r).cuts.at(-1)[1] - examOf(r).intro[0]) / BYTES + TAIL : PARTS_OF_EXAM[r.part].min * 60;
function beginPart() {
  const r = S.run; if (Recorder.live) Recorder.turn(); // what the microphone heard between the parts goes
  Object.assign(r, { phase: 'go', from: Date.now(), till: Date.now() + lasts(r) * 1000, seen: Date.now(), at: -1, repeats: 0, free: 0 });
  if (r.part === CONS) return playLine(0); go({}); if (r.part === SIM) playSpeech();
}
function playLine(i) {
  const r = S.run, cut = partNow(r).cuts[i]; if (Date.now() < r.free) return; if (!soundOf(r).sound) { soundOf(r).load(); return say('Getting the sound ready. Tap again in a moment.'); }
  if (i !== r.at) keepTake(); else { r.repeats++; if (Recorder.live) Recorder.turn(); } // after a repeat only your last version counts
  r.at = i; r.free = Date.now() + secs(cut) * 1000; keep(); draw();
  soundOf(r).play([cut], 1, { otherwise() { if (S.run !== r) return; r.free = 0; say('The line didn’t play. Tap “Play it again”. It doesn’t cost you a repeat.'); r.silent = true; draw(); } });
}
function playSpeech() {
  const r = S.run; r.lead = null;
  soundOf(r).play([examOf(r).intro, ...partNow(r).cuts], 1, { begun() { r.lead = Recorder.live ? (performance.now() - Recorder.began) / 1000 : null; keep(); }, otherwise() { if (S.run !== r) return; r.phase = 'part'; go({}); say('The recording didn’t start. Tap to try again.'); } });
}
function keepTake() { const r = S.run; if (Recorder.live && (r.part !== CONS || r.at >= 0)) Takes.put(takeKey(r.part, r.at), Recorder.turn()); }
function endPart() {
  const r = S.run; if (r.phase !== 'go') return; Voice.hush(); keepTake();
  r.used[r.part] = Math.round((Math.min(Date.now(), r.till) - r.from) / 1000); r.reached[r.part] = r.part === CONS ? r.at + 1 : partNow(r).lines.length; if (r.part === CONS) r.repeated = r.repeats; nextPart();
}
async function nextPart() {
  const r = S.run; if (r.part < SIM) return go({ run: { ...r, part: r.part + 1, phase: 'part' } });
  r.phase = 'done'; await Recorder.stop(); Recorder.clear(); Awake.let(); go({ run: { ...r, part: 0, at: 0, phase: 'mark' } });
}
// The speech can't be stopped. If the phone cuts it off, you decide: it counts as it stands, or an interruption calls the exam off.
function cutOff() {
  const r = S.run, heard = (r.seen - r.from) / 1000 - secs(examOf(r).intro); let at = 0; Voice.hush(); keepTake();
  r.reached[SIM] = partNow(r).cuts.filter(c => (at += secs(c)) <= heard).length; r.used[SIM] = Math.max(0, Math.round(heard)); r.phase = 'cut'; r.asking = false; go({});
}
document.addEventListener('visibilitychange', () => { const r = S.run; if (document.hidden && r?.kind === 'exam' && r.phase === 'go' && r.part === SIM) cutOff(); });
function reopenExam(r) { soundOf(r).load(); if (r.phase === 'go' && r.part === SIM) cutOff(); }
function callOff() {
  const r = S.run, at = Date.now(); Voice.hush(); Recorder.stop().then(() => Recorder.clear()); Awake.let(); Takes.clear();
  Store.save('extra-' + at, { type: 'exam', day: r.day, at, exam: r.exam, off: true, min: Math.round(r.sec / 6) / 10 }); go({ run: null, exam: null, tab: 'exam' });
}
setInterval(() => {
  const r = S.run; if (r?.kind !== 'exam' || document.hidden) return;
  const mic = $('[data-again]'); if (mic) mic.hidden = Recorder.live && Recorder.open();
  if (r.phase !== 'go') return; const now = r.seen = Date.now();
  if (now >= r.till) return endPart();
  const told = $('[data-told]'), busy = now < r.free; if (told) told.hidden = now < r.from + TO_READ * 1000;
  document.querySelectorAll('[data-wait]').forEach(b => b.disabled = busy);
}, 200);

/* Marking ------------------------------------------------------------------- */

async function hearSelf() { // your version of this line. A tap on the way there started it, so the phone lets it play
  const r = S.run, i = r.at, el = $('[data-do=examhear]'), key = takeKey(r.part, i), cuts = partNow(r).cuts, take = await Takes.get(key); if (S.run !== r || r.at !== i) return;
  if (!take) { r.noTake = true; return draw(); }
  if (Recorder.blob !== take) { Recorder.clear(); Recorder.blob = take; }
  try { await Recorder.read(); } catch { return say('I couldn’t read this recording, so mark it from memory.'); } if (S.run !== r || r.at !== i) return;
  const line = secs(cuts[i]), from = r.part === CONS ? line - .3 : (r.lead || 0) + secs(examOf(r).intro) + cuts.slice(0, i).reduce((n, c) => n + secs(c), 0) + 1;
  Recorder.hear(Math.max(0, from), r.part === CONS ? from + 600 : from + line + 5, { begun: () => (Voice.lit = el)?.classList.add('speaking') });
}
async function showTake() { // a document's recording plays whole
  const r = S.run, take = await Takes.get(takeKey(r.part)), spot = $('[data-take]'); if (!spot || S.run !== r) return;
  if (take && Recorder.blob !== take) { Recorder.clear(); Recorder.blob = take; Recorder.url = URL.createObjectURL(take); }
  spot.innerHTML = take ? `<audio controls src="${Recorder.url}"></audio>` : '<p class="note">There’s no recording of this part, so mark it from memory.</p>';
}
function moveMark(to) {
  const r = S.run; Voice.hush(); r.noTake = false;
  if (r.part >= CONS && to < r.reached[r.part] && to >= 0) { r.at = to; go({}); return hearSelf(); }
  if (to < 0) { if (r.part) { r.part--; r.at = r.part === CONS ? Math.max(0, r.reached[CONS] - 1) : 0; } return go({}); }
  if (r.part === SIM) return finishExam();
  Object.assign(r, { part: r.part + 1, at: 0 }); go({}); if (r.part >= CONS && r.reached[r.part]) hearSelf();
}
const linesOf = (r, part) => Object.fromEntries(examOf(r).parts[part].lines.map((_, i) => [i, i < r.reached[part] ? r.missed[`${part}-${i}`] || [] : details(examOf(r).parts[part].id, i).map((_, k) => k)]));
const scoredRuns = d => examOf(d).parts.map((p, n) => ({ n: p.id, lines: d.lines[n] }));
function finishExam() {
  const r = S.run, at = Date.now(), all = docs(), lines = examOf(r).parts.map((_, n) => linesOf(r, n)), runs = scoredRuns({ exam: r.exam, lines });
  const met = runs.map((x, n) => courtWords(x.n, Object.fromEntries(Object.entries(x.lines).filter(([i]) => i < r.reached[n])))), dropped = [...new Set(met.flatMap(w => w.dropped))]; // a term you never got to isn't a term you missed
  const doc = { type: 'exam', day: r.day, at, exam: r.exam, again: sittings(all).some(d => d.exam === r.exam), min: Math.round(r.sec / 6) / 10, scores: runs.map(scoreRun).map(s => s.of - s.lost), lines, used: r.used, reached: r.reached, repeats: r.repeated,
    cards: Object.fromEntries(dropped.map(key => [key, 0])), kept: [...new Set(met.flatMap(w => w.kept))].filter(key => !dropped.includes(key)), part: 'A mock exam' };
  Store.save('extra-' + at, JSON.parse(JSON.stringify(doc))); Recorder.clear(); Takes.clear(); go({ run: { ...r, phase: 'end', shown: 'extra-' + at } });
}

/* Screens ------------------------------------------------------------------- */

const partList = e => `<ul class="parts">${PARTS_OF_EXAM.map((p, n) => `<li><b>${p.name}</b><i>${p.min} min</i><span>${n === CONS ? `${e.parts[n].lines.length} lines, two repeats in all` : n === SIM ? `${e.parts[n].words} words, into Spanish` : `${e.parts[n].words} words, 2 of the minutes to read`}</span></li>`).join('')}</ul>`;
function examTab() {
  const all = docs(), done = results(all), next = nextExam(all), again = sittings(all).some(d => d.exam === next.id), last = done.at(-1), n = EXAMS.indexOf(next) + 1;
  return `<header class="pad"><p class="date">Practice for the oral exam</p>${S.exam ? `<h1>You have an exam to mark.</h1><p>Your marks so far and your recording are still here.</p>${button('examback', 'Go on marking', 'main')}`
    : `<h1>Mock exam ${n} of ${EXAMS.length}</h1><p>The whole exam, in the real order. Set aside 45 minutes, then about 40 to mark it. The marking can wait for later.</p>${again ? '<p>You’ve seen this one, so it will read higher than a new one.</p>' : ''}${button('exam', 'Set up the exam', 'main')}`}</header>
  <section>${last ? `<h2>Your latest result</h2>${resultBody(last)}${done.length > 1 ? `<h2>Every exam so far</h2>${examTrend(done)}` : ''}<details><summary>All your results</summary><ul class="log">${[...done].reverse().map(d => `<li><b>${short(d.day)}</b><span>${RANKS[rankOf(d.scores)].name}${d.again ? ', seen before' : ''}</span><i>${percents(d.scores).join(', ')}</i></li>`).join('')}</ul></details>` : partList(next)}
  <h3>How close it is to the real one</h3><p>The order, the word counts, the two repeats, the ${UNITS.sight + UNITS.cons + UNITS.sim} scored phrases and the levels come from the national exam’s guide and North Carolina’s own standards. The 22 minutes for consecutive are the short end of the guide’s 22 to 30. Showing no clock is my best guess, from its rule against watches.</p>
  <p>The scripts are invented. They match the official practice script in length and scored phrases, and the speech runs a little faster than the guide’s 120 words a minute. No certified interpreter has checked them.</p></section>`;
}
const examTop = (r, more = '') => `<p class="date">${more}<span>${r.phase === 'mark' ? 'Marking' : `Part ${r.part + 1} of 4`}, ${lower(PARTS_OF_EXAM[r.part].name)}</span></p>`;
function examView(r) { return `<div class="pad run">${{ ready: readyView, part: partView, go: goView, cut: cutView, done: () => '<p class="big">Getting your recording ready.</p>', mark: markView, end: examEnd }[r.phase](r)}</div>`; }

function readyView(r) {
  const sound = soundOf(r);
  return `<p class="date">${button('leave', 'Close', 'quiet')}</p>${Recorder.live || r.noMic ? `<h1>${Recorder.live ? 'Say a few words.' : 'No microphone.'}</h1>${Recorder.live ? `<p>The bar should move with your voice.</p>${micSign('')}` : '<p>Close the app fully and open it to try again. Without a recording you mark from memory, and that’s a much weaker estimate.</p>'}<p>From here on the time keeps running, even if you close the app. There’s no help and no clock.</p><div class="foot">${button('exambegin', 'Begin the exam', 'main')}</div>`
    : `<h1>Get ready</h1><ul class="ticks"><li><b>Headphones</b> for the simultaneous, or the speaker’s voice gets into your recording.</li><li><b>Paper and a pen.</b> Notes are allowed in every part.</li><li><b>A quiet 45 minutes.</b> Turn on Do Not Disturb, because a call cuts the recording off.</li></ul><p>Your recording stays on this phone and is gone once you’ve marked it.</p>
    <div class="foot">${sound.state === 'failed' ? `<p>The exam’s sound didn’t download. Check your signal.</p>${button('examload', 'Try again', 'main')}` : sound.sound ? button('exammic', 'Turn on the microphone', 'main') : '<p role="status">Getting the exam’s sound. It’s 4 MB, and only this once.</p>'}</div>`}`;
}
const TOLD = [
  'You have six minutes for all of it. Take up to two to read it to yourself, and you’ll see a line when they’re over. Start sooner if you like.', 'Six minutes again, and up to two of them to read.',
  'After each line, interpret it into the other language, in the first person. Then tap for the next one. You can have two lines repeated in the whole part. If you start over, only your last version counts.',
  'Headphones on. A short introduction lets you set the volume, and then the speaker doesn’t stop for about seven minutes. Interpret into Spanish, right behind.',
];
const stopping = r => r.asking ? `<div class="note"><p>${r.phase === 'go' && r.part === SIM ? 'Stop the speaker? On the real exam that ends the part.' : 'Stop this exam? You get no result, and its scripts count as seen.'}</p><div class="two">${button('examask', 'Keep going', 'main')}${button(r.phase === 'go' && r.part === SIM ? 'examcut' : 'examoff', 'Stop it', 'plain')}</div></div>` : '';
const stopLink = r => r.asking ? '' : button('examask', 'Stop', 'quiet', 1);
const micHere = () => `${micSign('Not recording.')}<button class="small" data-again data-do="exammic" ${Recorder.live ? 'hidden' : ''}>Turn the microphone on</button>`;
function partView(r) {
  const p = PARTS_OF_EXAM[r.part]; return `${examTop(r, stopLink(r))}${stopping(r)}<h1>${p.head}</h1><p>${TOLD[r.part]}</p>${micHere()}<div class="foot">${soundOf(r).sound || r.part < CONS ? button('exampart', p.act, 'main') : soundOf(r).state === 'failed' ? `<p>The exam’s sound didn’t load.</p>${button('examload', 'Try again', 'main')}` : '<p role="status">Getting the sound ready.</p>'}</div>`;
}
function goView(r) {
  const p = partNow(r), mic = micHere();
  if (r.part < CONS) return `${examTop(r, stopLink(r))}${stopping(r)}<div class="paper" lang="${r.part ? 'es' : 'en'}">${p.lines.map(([, text]) => `<p>${esc(plain(text))}</p>`).join('')}</div>
    <div class="foot held"><p class="note" data-told ${Date.now() < r.from + TO_READ * 1000 ? 'hidden' : ''}><b>Two minutes are up. Begin interpreting now.</b></p>${mic}${button('examdone', 'I finished', 'main')}</div>`;
  if (r.part === SIM) return `${examTop(r, stopLink(r))}${stopping(r)}<div class="card hear"><p class="big">Interpret into Spanish, right behind.</p>${mic}</div><p>Keep this screen open. Leaving it stops the speaker, and that ends the part.</p>`;
  const [who] = p.lines[r.at], last = r.at + 1 === p.lines.length, left = REPEATS - r.repeats, wait = (act, label, cls, arg) => button(act, label, cls, arg).replace('<button', `<button data-wait ${Date.now() < r.free ? 'disabled' : ''}`);
  return `${examTop(r, stopLink(r))}${stopping(r)}<div class="card hear"><p class="big">Interpret into ${who === 'Q' ? 'Spanish' : 'English'}.</p><p>Speak as ${who === 'Q' ? 'the lawyer' : 'the witness'}, in the first person.</p>${mic}</div>
    <div class="foot"><div class="stack">${last ? wait('examdone', 'I finished', 'main') : wait('examline', 'Next line', 'main', r.at + 1)}${r.silent ? wait('examretry', 'Play it again', 'plain') : left > 0 ? wait('examline', `Repeat it, ${left} left`, 'plain', r.at) : '<p>No repeats left.</p>'}</div></div>`;
}
const cutView = r => `${examTop(r)}<h1>The speaker stopped.</h1><p>On the real exam the speech can’t be stopped, so the part ends there, and what you didn’t hear counts as wrong. You heard ${r.reached[SIM]} of its ${partNow(r).lines.length} stretches.</p><div class="foot"><div class="stack">${button('examcount', 'Count it as it stands', 'main')}${button('examoff', 'I was interrupted, call the exam off', 'plain')}</div></div>`;

function markView(r) {
  const p = partNow(r), of = p.lines.length, got = r.reached[r.part], unheard = got < of ? `<p class="note">You didn’t get to the last ${plural(of - got, 'line')}. Their phrases count as lost, as on the exam.</p>` : '';
  const tap = 'Tap each phrase you left out or changed. Any right wording counts, from any country.', foot = label => `<div class="foot"><div class="two">${r.part || r.at ? button('exammark', 'Back', 'plain', r.at - 1) : button('leave', 'Later', 'plain')}${button('exammark', label, 'main', r.part < CONS ? 1e3 : r.at + 1)}</div></div>`;
  if (r.part < CONS) { setTimeout(showTake); return `${examTop(r, button('leave', 'Close', 'quiet'))}<h1>What did you lose?</h1><p>Hear yourself. ${tap}</p><div class="heard-all" data-take></div>${p.lines.map((_, i) => lineToMark(p.id, i, lineKey(r, i), r.missed)).join('')}${foot(PARTS_OF_EXAM[r.part + 1].name)}`; }
  if (!got) return `${examTop(r, button('leave', 'Close', 'quiet'))}<h1>Nothing to mark here.</h1>${unheard}${foot(r.part === SIM ? 'See your result' : 'Go on')}`;
  return `${examTop(r, button('leave', 'Close', 'quiet'))}<p class="count">Line ${r.at + 1} of ${got}</p>${r.at ? '' : `<h1>What did you lose?</h1><p>${tap}</p>${unheard}`}${r.noTake ? '<p class="note">There’s no recording of this line, so mark it from memory.</p>' : button('examhear', 'Hear yourself', 'plain')}
  ${lineToMark(p.id, r.at, lineKey(r, r.at), r.missed)}${details(p.id, r.at).length ? '' : '<p class="count">Nothing is scored in this line.</p>'}${foot(r.at + 1 < got ? 'Next line' : r.part === SIM ? 'See your result' : 'Simultaneous')}`;
}

const percents = scores => Object.entries(partsKept(scores)).map(([part, n]) => `${Math.floor(n / UNITS[part] * 100)}%`);
function resultBody(d) {
  const rank = rankOf(d.scores), kept = partsKept(d.scores), next = { a1: [], a2: ['a1'], b: ['a2', 'a1'] }[rank] || ['b', 'a2'], worst = lostByKind(scoredRuns(d)).filter(k => k.lost).sort((a, b) => b.lost - a.lost)[0];
  return `<div class="rank"><small>Practice estimate</small><b>${RANKS[rank].name}</b><p>${RANKS[rank].who && RANKS[rank].who + '. '}${whyRank(d.scores)}</p></div>
  <ul class="levels">${Object.entries(kept).map(([part, n], i) => `<li><b>${PARTS[part]}</b><strong>${percents(d.scores)[i]}</strong><i>${n} of ${UNITS[part]}</i><div class="bar"><i class="a" style="width:${n / UNITS[part] * 100}%"></i></div></li>`).join('')}</ul>
  <p class="count">The two lines are at 70% and 80%. Your documents: ${d.scores[0]} of 25 into Spanish, ${d.scores[1]} of 25 into English.</p>
  ${next.map(level => { const need = missing(d.scores, level); return need.length ? `<p><b>For ${RANKS[level].name.replace(' range', '')}, ${RANKS[level].who}:</b> ${need.map(([part, n]) => `${n} more ${n === 1 ? 'phrase' : 'phrases'} in ${lower(PARTS[part])}`).join(', ')}.</p>` : ''; }).join('')}
  ${workOn(worst)}<p class="count">From your own marks, not an official score. ${d.again ? 'You’d seen these scripts before, so it reads high. ' : 'The scripts are meant to be as hard as the real ones or a little harder. '}The levels are North Carolina’s, and a real one also takes its paperwork.</p>`;
}
function examTrend(done) {
  const W = 340, H = 170, few = done.slice(-10), x = i => 34 + (few.length < 2 ? .5 : i / (few.length - 1)) * (W - 56), y = share => 12 + (1 - Math.max(.3, share)) / .7 * (H - 36), rows = [['sight', 'c'], ['cons', 'a'], ['sim', 'g']];
  return `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Each part’s share of phrases kept, from your first exam to your latest">${[.7, .8].map(s => `<path class="goal" d="M34 ${y(s)}H${W - 8}"/><text x="28" y="${y(s) + 4}" text-anchor="end">${s * 100}</text>`).join('')}
    ${rows.map(([part, cls]) => { const at = few.map((d, i) => [x(i), y(partsKept(d.scores)[part] / UNITS[part])].map(v => v.toFixed(1))); return `<path class="run ${cls}" d="M${at.map(p => p.join(' ')).join('L')}"/>${at.map(([cx, cy]) => `<circle class="${cls}" cx="${cx}" cy="${cy}" r="4.5"/>`).join('')}`; }).join('')}
    ${few.map((d, i) => i && i < few.length - 1 ? '' : `<text x="${x(i)}" y="${H - 4}" text-anchor="${i ? 'end' : 'start'}">${short(d.day)}</text>`).join('')}</svg><p class="key-line">${rows.map(([part, cls]) => `<span><i class="${cls}"></i>${PARTS[part]}</span>`).join('')}</p>`;
}
function examEnd(r) { const d = docs()[r.shown], lost = Object.keys(d.cards).length; return `<p class="date">Mock exam, ${short(d.day)}</p>${resultBody(d)}${lost ? `<p>${plural(lost, 'court term')} you lost ${lost === 1 ? 'joins' : 'join'} your daily cards.</p>` : ''}<div class="foot">${button('leave', 'Finish', 'main')}</div>`; }

const examActs = {
  exam: openExam, examback: () => go({ run: S.exam, exam: null }), examload() { soundOf(S.run).load(); draw(); }, exammic: examMic, exambegin: beginExam, exampart: beginPart, examdone: endPart, examline: i => playLine(+i),
  examretry() { const r = S.run; r.silent = false; r.repeats--; playLine(r.at); }, examcount: nextPart, examoff: callOff, examask(v) { S.run.asking = !!v; keep(); draw(); },
  examhear: hearSelf, examcut: cutOff, exammark: to => moveMark(+to),
};
