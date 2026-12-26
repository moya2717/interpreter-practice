// The slip report: one short page every Sunday on the kind of detail you lost most that week, and a ten minute round built from it.
// Like the rest of your progress it's worked out from the saved rounds, so nothing is stored for it. A round that came from a report stays out of the next one, because it holds mostly one kind.
const ENOUGH = 8, SLIPS = 6, SHOWN_SLIPS = 5; // details of a kind before it says anything, matters in the round, and lost details it lists
const daysBefore = (day, n) => { const d = local(day); d.setDate(d.getDate() - n); return iso(d); };
const isSunday = () => local(iso()).getDay() === 0, sunday = () => daysBefore(iso(), local(iso()).getDay()); // today, or the last one
const weekTo = (all, end) => { const inWeek = x => x.day <= end && x.day > daysBefore(end, 7); return [...scriptRuns(all).filter(r => inWeek(r) && !r.slip), ...results(all).filter(inWeek).flatMap(d => scoredRuns(d).map((r, n) => ({ n: r.n, mode: 'exam', day: d.day, lines: Object.fromEntries(Object.entries(r.lines).filter(([i]) => i < d.reached[n])) })))]; }; // a line you never got to isn't a slip

function slipReport(all, end) {
  const rounds = weekTo(all, end), kinds = lostByKind(rounds), known = kinds.filter(k => k.of >= ENOUGH), top = known.find(k => k.lost > 1);
  const before = top && lostByKind(weekTo(all, daysBefore(end, 7))).find(k => k.kind === top.kind && k.of >= ENOUGH), sum = k => kinds.reduce((n, x) => n + x[k], 0);
  const lost = top ? [...rounds].reverse().flatMap(r => Object.entries(r.lines).flatMap(([i, gone]) => gone.map(k => ({ ...details(r.n, i)[k], n: r.n, i, k, r })))).filter((d, at, list) => d.kind === top.kind && list.findIndex(x => x.n === d.n && x.i === d.i && x.k === d.k) === at) : [];
  return { rounds, kinds, known, top, before, of: sum('of'), lost: sum('lost'), examples: lost.slice(0, SHOWN_SLIPS) };
}
// Names hardly come up in the docket, so for those the round is a sheet of the note-taking gym.
const slipRound = kind => kind === 'p' ? openNotes(kind) : openDocket(kind);
const slipPlayed = (all, end) => runs(all).filter(r => r.slip && r.day >= end).at(-1);

/* Screens ------------------------------------------------------------------ */

const reportRow = all => `<ol class="steps"><li class="${slipPlayed(all, sunday()) ? 'done' : ''}"><button data-do="report"><b>Your slip report</b><i>10 min</i><span>What got lost this week, and a round built from it.</span></button></li></ol>`;
const inHundred = k => `${Math.round(k.share * 100)}%`;
function reportView() {
  const all = docs(), end = sunday(), w = slipReport(all, end), { top, before } = w, played = slipPlayed(all, end), name = top && lower(KINDS[top.kind].name), next = pretty(daysBefore(end, -7), { weekday: 'long', month: 'short', day: 'numeric' });
  const page = (head, line, body = '') => `<header class="pad"><p class="date">${short(daysBefore(end, 6))} to ${short(end)}</p><h1>${head}</h1><p>${line}</p>${w.rounds.length ? button('slips', `Play the 10 minute round${top ? '' : ', a bit of everything'}`, 'main', top?.kind || 'mix') : ''}</header>
  <section>${played ? `<p class="note">${(s => `Round done. You kept ${s.of - s.lost} of ${s.of} details in it.`)(scoreRun(played))}</p>` : ''}${body}
    <p class="fine">Counted from your own marks in games, scripts and mock exams, Monday to Sunday. It isn’t an exam score.</p>${button('tab', 'All your progress', 'quiet', 'progress')}</section>`;
  if (!w.rounds.length) return page('No slips to report yet.', `Every round you mark from Monday to Sunday counts. The next report is ready on ${next}.`);
  const rows = `<h2>What got lost</h2><ul class="rows wide">${w.kinds.map(k => `<li><b>${KINDS[k.kind].name}</b>${bar([[k.lost, 'c']], k.of)}<i>${k.lost} of ${k.of}</i></li>`).join('')}</ul>`;
  if (!w.known.length) return page('It’s early to call it.', `You marked ${plural(w.of, 'detail')} this week. I need at least ${ENOUGH} of one kind before I say it’s a habit.`, rows);
  if (!top) return page('Hardly anything got lost.', `You kept ${w.of - w.lost} of ${w.of} details, and nothing stands out.`, rows);
  return page(`You lost ${name} most.`, `${top.lost} of ${top.of} got away, about ${inHundred(top)}.${before ? ` The week before it was ${inHundred(before)}.` : ''}`,
    `<p class="note">${KINDS[top.kind].tip}</p><h2>The ones that got away</h2><ul class="slips">${w.examples.map(d => { const { who, answer } = lineOf(d.n, d.i), [from, to] = who === 'Q' ? ['en', 'es'] : ['es', 'en']; return `<li><b lang="${from}">${esc(d.text)}</b><span lang="${to}">${esc(answerParts(answer).find(p => p.k === d.k).text)}</span><i>${short(d.r.day)}, ${d.r.mode === 'exam' ? 'mock exam' : lower(GAMES[gameOf(d.r)] || 'a script')}</i></li>`; }).join('')}</ul>${rows}`);
}
const reportActs = { report: () => go({ tab: 'report', run: null }), slips: slipRound };
