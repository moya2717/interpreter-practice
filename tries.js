// Every try is kept: what you said, line by line, and the marks on the part you got to, also when you end a game early or start it over.
// An early round lies under "early" in its entry, apart from the finished ones, so a record that needs an ending never counts it.
const sayLine = (r, n, i, said) => { if (said) ((r.log ||= {})[n] ||= {})[i] = said; };

// What's already settled on each line. A line you've only just heard doesn't count, and neither does one with a question still open.
const DECIDED = ['react', 'objection', 'ruling'];
function linesDone(r) {
  if (r.slips) { const i = r.lines[r.at - !r.fault]; return i == null ? {} : { [i]: r.slips }; }
  const upto = r.at + (DECIDED.includes(r.phase) || r.phase === 'mark' && !!r.marked && !r.unsure?.length);
  return Object.fromEntries(r.lines.slice(0, upto).filter(i => r.missed?.[i]).map(i => [i, r.missed[i]]));
}
// A round of your words against a whole text: what it isn't sure of stays apart as "open", never as missed. Without words, your own marks count up to the last one you made.
function linesHeard(r, rows) {
  const open = {}, wrong = {}, mine = c => rows.some(x => x.row === c.row), all = openIn(r).filter(mine), upto = r.checks ? rows.length : 1 + Math.max(-1, ...rows.filter(x => r.missed[x.row]?.length).map(x => x.row));
  all.forEach(c => c.fact || (open[c.i] ||= []).push(c.k)); (r.checks || []).filter(c => mine(c) && c.fact && c.said === false).forEach(c => (wrong[c.i] ||= []).push(c.fact));
  return { lines: Object.fromEntries(rows.slice(0, upto).map(x => [x.i, r.missed[x.row] || []])), ...Object.keys(open).length && { open }, ...Object.keys(wrong).length && { wrong } };
}
function earlyRuns(r) {
  if (isSim(r)) return simSoFar(r); if (isSight(r)) return sightSoFar(r);
  if (r.fight) { const rounds = r.fight.slice(0, r.round + 1).map((x, n) => ({ n: x.n, calls: n === r.round && x.calls.length < CALLS ? callsSoFar(r) : x.calls })).filter(x => x.calls.length); return rounds.length ? [{ t: 'steal', foe: r.foe, n: rounds[0].n, rounds }] : []; }
  if (r.now?.t !== 'script' || !r.lines) return [];
  const lines = linesDone(r), { n, mode, pick } = r.now; return Object.keys(lines).length ? [{ t: 'script', n, mode, pick, lines, added: r.added, ...wrongIn(r, lines), ...r.slip && { slip: r.slip }, ...r.trial && { trial: true } }] : [];
}
const wrongIn = (r, lines) => { const list = Object.entries(r.wrong || {}).filter(([i, all]) => all.length && lines[i]); return list.length ? { wrong: Object.fromEntries(list) } : {}; };
function wordsSoFar(r, early) { // the court terms in it: kept, or gone
  if (r.fight) return wordsOfRun(r); const all = early.filter(x => x.lines).map(x => [courtWords(x.n, Object.fromEntries(Object.entries(x.lines).map(([i, lost]) => [i, [...lost, ...x.open?.[i] || []]]))).kept, courtWords(x.n, x.lines).dropped]);
  const dropped = [...new Set(all.flatMap(x => x[1]))]; return { kept: [...new Set(all.flatMap(x => x[0]))].filter(key => !dropped.includes(key)), dropped };
}
// Called whenever a round is left, so its minutes, words and marks are never lost. The minutes start again from zero after it.
function keepPart(r) {
  if (r.phase === 'end' || r.kind === 'exam') return; const early = earlyRuns(r), words = wordsSoFar(r, early), cards = { ...r.marks, ...lostCards(words) }, at = Date.now(), part = GAMES[r.kind === 'lawyer' ? 'lawyer' : gameOf(r.now || {})] || (r.kind === 'terms' ? 'your cards' : 'a script');
  if (Object.keys(cards).length || early.length || r.log || r.results?.length) Store.save('extra-' + at, JSON.parse(JSON.stringify({ type: 'extra', kind: r.kind, day: r.day, min: Math.round(r.sec / 6) / 10, at, cards, part, kept: words.kept, ...early.length && { early }, ...r.results?.length && { results: r.results }, log: r.log })));
  r.sec = 0; delete r.log; if (isSim(r)) Object.assign(r, { speech: '', when: [], lag: {}, missed: {}, checks: null, heard: null }); // nothing is kept twice
}

/* On Progress -------------------------------------------------------------- */

const triesIn = d => [...(d.results || []).filter(x => x.t === 'script' && x.lines), ...(d.early || []).filter(x => x.t === 'script').map(x => ({ ...x, early: true }))];
const undecided = x => Object.values(x.open || {}).flat().length;
function reachedIn(x) { const all = Object.keys(x.lines).filter(i => /^\d+$/.test(i)), of = scriptOf(x.n)?.lines.length; return all.length && of ? `Up to line ${Math.max(...all.map(Number)) + 1} of ${of}` : ''; }
function earlyRow(x) {
  if (x.t === 'steal') { const calls = x.rounds.flatMap(r => r.calls); return line(short(x.day), wins(calls), calls.length, 'Calls won'); }
  const s = scoreRun(x), open = undecided(x); return line(short(x.day), s.of - s.lost - open, s.of, `${reachedIn(x)}${open ? `, ${open} undecided` : ''}`) || `<li><b>${short(x.day)}</b><span>Not marked</span></li>`;
}
const SHOWN_TRIES = 10;
function triesView(all) {
  const tries = byTime(all).filter(d => triesIn(d).length || d.log), said = tries.flatMap(d => Object.values(d.log || {}).flatMap(o => Object.values(o))).join(' ').split(/\s+/).filter(Boolean).length; if (!tries.length) return '';
  return `<h2>What you said</h2><p>Your last tries, line by line, also the ones you ended early.${said ? ` ${plural(said, 'word')} so far.` : ''} It stays with your entries.</p><ul class="tries">${tries.slice(-SHOWN_TRIES).reverse().map(tryRow).join('')}</ul>`;
}
function tryRow(d) {
  const runsIn = triesIn(d), ids = [...new Set([...runsIn.map(x => x.n), ...Object.keys(d.log || {}).map(n => scriptOf(n) ? n : +n)])].filter(scriptOf), sums = runsIn.map(scoreRun), of = sums.reduce((n, s) => n + s.of, 0), open = runsIn.reduce((n, x) => n + undecided(x), 0), kept = of - open - sums.reduce((n, s) => n + s.lost, 0);
  const first = scriptOf(ids[0]), early = runsIn.some(x => x.early || x.upto != null) || !runsIn.length; if (!first) return '';
  return `<li class="try"><details><summary><b>${esc(first.title || first.case || GAMES[gameOf(runsIn[0] || {})] || 'A script')}</b><span>${short(d.day)}, ${lower(whereIn(d))}${early ? ', ended early' : ''}</span><i>${of ? `${kept} of ${of}` : ''}</i></summary>${open ? `<p>${plural(open, 'detail')} left undecided, so this one isn’t in your scores.</p>` : ''}${ids.map(n => tryLines(n, runsIn.find(x => x.n === n), d.log?.[n])).join('')}</details></li>`;
}
function tryLines(n, x, words) {
  const own = [...new Set([...Object.keys(x?.lines || {}), ...Object.keys(words || {})])].filter(i => lineOf(n, i)); own.sort((a, b) => parseInt(a) - parseInt(b));
  return `${words ? '' : `<p>${x?.mode === 'sim' ? 'The app didn’t write down your words here. The marks are your own.' : 'No words were written down, so the marks are your own.'}</p>`}${own.map(i => { const { who, text, answer } = lineOf(n, i), [from, to] = who === 'Q' ? ['en', 'es'] : ['es', 'en'], lost = x?.lines?.[i] || [], wrong = x?.wrong?.[i] || [];
    return `<div class="said"><p lang="${from}">${esc(plain(text))}</p>${words?.[i] ? side('You said', [[words[i], '']], to, MISS[0]) : ''}<p class="side"><span>Answer</span> <span lang="${to}">${answerParts(answer).map(p => lost.includes(p.k) ? green(esc(p.text)) : esc(p.text)).join('')}</span></p>${wrong.map(f => `<p>You said ${quoted(f.mine, to)} for ${quoted(f.want, to)}.</p>`).join('')}</div>`; }).join('')}`;
}
