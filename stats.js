// Everything the app says about your progress is worked out here, from the saved steps. No totals are stored.
const KINDS = {
  n: { name: 'Numbers, dates and times', tip: 'Write numbers and dates down first, before anything else.' },
  p: { name: 'Names and places', tip: 'Write names down first, even just the first letters.' },
  h: { name: 'Negatives and hedges', tip: 'Words like “no”, “only” and “I think” change the answer, so give them a symbol of their own.' },
  l: { name: 'Legal terms', tip: 'Say each legal term aloud in a full sentence when you go through the day’s set.' },
  m: { name: 'Key facts', tip: 'Go back to retelling a line without notes, then add your notes again.' },
  t: { name: 'Tone and sayings', tip: 'Keep the insult, the joke or the courtesy as strong as it was. For a saying, carry what it means.' },
};
const PARTS = { cons: 'Consecutive', sight: 'Sight translation', sim: 'Simultaneous' };

const segments = line => line.split(/(\{\w[^}]*\})/).filter(Boolean).map(s => {
  const m = s.match(/^\{(\w)(?:@([\w-]+))?:([^}]*)\}$/);
  return m ? { kind: m[1], term: m[2], text: m[3] } : { text: s };
});
const plain = line => segments(line).map(s => s.text).join('');
// A line of a witness script or of a game's story, by its place in it. A letter in front says that it only comes up because of what you did:
// b where a lost word turned the talk, c the line itself again to correct the record, e how a later case opens, w what a race says while it's wary of you,
// d what they say about the document you read before it, and its sentence once more.
const scriptOf = n => PLAN.scripts[n - 1] || [...SCENES, ...RALLIES, ...MATCHES, ...SHEETS, ...COURT.parts, ...PAPERS, ...SEQUELS.papers, ...EXAMS.flatMap(e => e.parts), DOCKET, ...Cases.scenes, ...Cases.speeches].find(s => s.id === n);
function lineOf(n, i) {
  const s = scriptOf(n), [, how, at] = /^([bcdew])(\d+)$/.exec(i) || [], own = s?.[{ b: 'branches', d: 'about', e: 'openers', w: 'cold' }[how]]?.[at], k = at ?? i;
  return own ? { who: own.line[0], text: own.line[1], answer: own.answer, cut: own.cut } : s?.lines[k] && { who: s.lines[k][0], text: s.lines[k][1], answer: s.answers[k], cut: s.cuts?.[k] };
}
// The answer line, cut the same way. Each detail keeps its number from the original, whatever order it comes in.
const answerParts = line => line.split(/(\{\d+:[^}]*\})/).filter(Boolean).map(s => {
  const m = s.match(/^\{(\d+):([^}]*)\}$/);
  return m ? { k: m[1] - 1, text: m[2].split('|')[0], versions: m[2].split('|') } : { text: s };
});
const numbered = line => { let k = 0; return segments(line).map(s => s.kind ? { ...s, k: k++ } : s); };
const details = (n, i) => segments(lineOf(n, i)?.text || '').filter(s => s.kind);

const byTime = docs => Object.entries(docs).map(([id, d]) => ({ id, ...d })).sort((a, b) => (a.at || 0) - (b.at || 0));
const steps = docs => byTime(docs).filter(d => d.type === 'step');
const words = docs => byTime(docs).filter(d => d.type === 'word');

// A term is solid once you get it right on two different days in a row. Miss it and it goes back on the missed list.
function termHistory(docs) {
  const h = {};
  for (const d of byTime(docs)) for (const [key, right] of Object.entries(d.cards || {})) {
    const t = h[key] ||= { missed: 0, streak: 0, day: '' };
    if (!right) { t.missed++; t.streak = 0; }
    else if (t.day !== d.day || !t.streak) t.streak++;
    t.day = d.day;
  }
  return h;
}
const termState = t => !t ? 'new' : t.streak >= 2 ? 'solid' : t.missed ? 'missed' : 'learning';

const allTerms = docs => [
  ...PLAN.sets.flatMap(s => s.terms.map(([en, es], i) => ({ key: `${s.n}-${i}`, set: s.n, en, es }))),
  ...words(docs).filter(w => w.en && w.es).map(w => ({ key: w.id, set: 'class', en: w.en, es: w.es })),
];

const runs = docs => byTime(docs).filter(d => ['step', 'extra'].includes(d.type)).flatMap(s => (s.results || []).map(r => ({ ...r, day: s.day })));

function scoreRun(r) {
  const out = { of: 0, lost: 0, kinds: {} };
  const dates = Object.values(r.wrong || {}).flat().length; if (dates) { out.of = out.lost = dates; out.kinds.n = { of: dates, lost: dates }; } // a day, a number or a time you changed where the line has no detail
  for (const [i, missed] of Object.entries(r.lines)) details(r.n, i).forEach((d, k) => {
    const c = out.kinds[d.kind] ||= { of: 0, lost: 0 };
    out.of++; c.of++;
    if (missed.includes(k)) { out.lost++; c.lost++; }
  });
  return out;
}
// With the part you did of a round you ended early, unless some of it is still undecided.
const scriptRuns = docs => byTime(docs).filter(d => ['step', 'extra'].includes(d.type)).flatMap(d => [...d.results || [], ...(d.early || []).filter(r => !r.open).map(r => ({ ...r, early: true }))].map(r => ({ ...r, day: d.day }))).filter(r => r.t === 'script' && r.mode !== 'mock' && Object.keys(r.lines).length);
const scenePlays = (docs, kind) => runs(docs).filter(r => r.mode === 'scene' && scriptOf(r.n)?.kind === kind && r.mend == null);
const wholeRuns = docs => scriptRuns(docs).filter(r => !r.early && r.pick === 'all' && ['interpret', 'score'].includes(r.mode));

function lostByKind(rs) {
  const sum = {};
  for (const r of rs) for (const [k, c] of Object.entries(scoreRun(r).kinds)) {
    const s = sum[k] ||= { of: 0, lost: 0 };
    s.of += c.of; s.lost += c.lost;
  }
  return Object.entries(sum).map(([kind, c]) => ({ kind, ...c, share: c.lost / c.of })).sort((a, b) => b.share - a.share);
}

// The lines that need another try: most missed first, longest first when level.
function pickLines(docs, n, pick) {
  const lines = scriptOf(n).lines.map((l, i) => i), size = i => plain(lineOf(n, i).text).split(' ').length;
  const [, from, to] = pick.match(/^lines(\d+)-(\d+)$/) || [];
  if (from) return lines.slice(from - 1, to);
  const [, how, count] = pick.match(/^(first|worst|longest)(\d)$/) || [];
  if (!how) return lines;
  if (how === 'first') return lines.slice(0, count);
  const last = wholeRuns(docs).filter(r => r.n === n).pop(), missed = i => how === 'worst' && last?.lines[i]?.length || 0;
  return lines.sort((a, b) => missed(b) - missed(a) || size(b) - size(a)).slice(0, count).sort((a, b) => a - b);
}

// What you lose most lately. It needs at least 8 marked details of a kind before it says anything about it.
const weakKind = docs => lostByKind(scriptRuns(docs).slice(-5)).find(k => k.of >= 8 && k.share >= .15);
// One honest sentence, or none.
function advice(docs) {
  const worst = weakKind(docs);
  if (worst) return { head: `${KINDS[worst.kind].name} are what you lose most.`, body: `You missed ${worst.lost} of ${worst.of} in your latest drills. ${KINDS[worst.kind].tip}` };
  const t = runs(docs).filter(r => r.t === 'tally').slice(-3), sum = k => t.reduce((n, r) => n + r[k], 0);
  if (sum('left') + sum('added') + sum('changed') >= 4) {
    const top = ['left', 'added', 'changed'].sort((a, b) => sum(b) - sum(a))[0];
    return { head: { left: 'Leaving things out is your most common slip.', added: 'Adding words is your most common slip.', changed: 'Changing the meaning is your most common slip.' }[top],
      body: `${sum(top) === 1 ? 'Once' : sum(top) + ' times'} in your last ${t.length === 1 ? 'recording' : t.length + ' recordings'}. ${{ left: 'Stay a few words closer to the speaker.', added: 'Say only what was said, even when it sounds unfinished.', changed: 'Wait for the verb before you start the sentence.' }[top]}` };
  }
  if (scriptRuns(docs).length) return { head: 'You’re keeping most of the details.', body: 'Nothing stands out as a weak spot in your latest drills.' };
  return null;
}

// The runaway lawyer. Your best comes from your own marks.
const lawyerRounds = docs => runs(docs).filter(r => r.t === 'lawyer');
const bestRound = docs => lawyerRounds(docs).reduce((b, r) => ({ row: Math.max(b.row, r.row), level: Math.max(b.level, r.level) }), { row: 0, level: 1 });
// Terms from the plan you missed before today, on a card or in the game, until you keep them in a game or they're solid.
function owed(docs, today) {
  const h = termHistory(docs), missed = {};
  for (const d of byTime(docs)) {
    for (const [key, right] of Object.entries(d.cards || {})) if (!right) missed[key] = d.at;
    for (const r of d.results || []) (r.kept || []).forEach(key => delete missed[key]);
  }
  return Object.keys(missed).filter(key => /^\d+-\d+$/.test(key) && missed[key] < today && termState(h[key]) === 'missed');
}
const droppedSince = (docs, today) => byTime(docs).filter(d => d.at >= today).flatMap(d => Object.keys(d.cards || {}).filter(key => !d.cards[key]));

const ladder = docs => runs(docs).filter(r => r.ladder);
const stepId = (day, i) => `step-${day}-${i}`;
const doneSteps = (docs, day) => day.steps.map((s, i) => docs[stepId(day.date, i)]);
function dayState(docs, day) {
  const done = doneSteps(docs, day);
  if (done.every(Boolean)) return 'full';
  if (day.course && done[0]) return 'course';
  return done.some(Boolean) ? 'part' : '';
}
const PRACTICE = ['step', 'extra', 'exam']; // the entries that are practice, not notes or class hours
const minutes = docs => Math.round(byTime(docs).reduce((n, d) => n + (PRACTICE.includes(d.type) ? d.min || 0 : 0), 0));
const weakest = (docs, mock) => steps(docs).filter(s => s.weak?.mock === mock).pop()?.weak.part;

if (typeof module === 'object') module.exports = { segments, plain, details, termHistory, termState, allTerms, scoreRun, scriptRuns, wholeRuns, lostByKind, pickLines, advice, dayState, weakest, minutes, runs, ladder, owed, droppedSince, bestRound };
