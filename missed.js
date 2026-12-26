// The words you miss most, in every game, script and card, worked out from the saved rounds like everything else on the Progress page.
const GAMES = { contact: 'First contact', witness: 'Mock witness', book: 'From your books', rally: 'The rally', steal: 'Steal the point', docket: 'The docket', notes: 'Note-taking gym', shadow: 'Shadowing', sim: 'Simultaneous', sight: 'Sight translation', lawyer: 'Runaway lawyer' };
const gameOf = r => r.mode === 'scene' ? scriptOf(r.n)?.kind || 'book' : GAMES[r.mode || r.t] ? r.mode || r.t : ''; // a case you removed was one from your books
const whereIn = d => d.part || GAMES[gameOf(d.results?.[0] || {})] || (d.kind === 'terms' ? 'your cards' : d.results ? 'a script' : 'a game you closed early');

// The words one saved round brought up: true if it got away. The games save theirs, and a script's come from the details you marked.
function wordsMet(d) {
  const met = Object.fromEntries(Object.entries(d.cards || {}).map(([key, right]) => [key, !right]));
  (d.kept || []).forEach(key => met[key] ||= false);
  for (const r of d.results || []) {
    const { kept = [], dropped = [] } = r.kept ? r : r.lines && r.mode !== 'same' ? courtWords(r.n, r.lines) : {}; // telling it again in the same language says nothing about the term
    kept.forEach(key => met[key] ||= false); dropped.forEach(key => met[key] = true);
  }
  return met;
}
function wordRecords(all) {
  const out = {};
  for (const d of byTime(all)) for (const [key, lost] of Object.entries(wordsMet(d))) {
    const w = out[key] ||= { key, met: 0, missed: 0, days: new Set() }; w.met++;
    if (lost) { w.missed++; w.days.clear(); w.day = d.day; w.where = whereIn(d); } else w.days.add(d.day);
  }
  return out;
}
// Most missed first. A word leaves the list once you've had it right on two different days since, unless your cards still have it as missed.
function mostMissed(all) {
  const h = termHistory(all), names = Object.fromEntries(allTerms(all).map(t => [t.key, t])), missed = Object.values(wordRecords(all)).filter(w => w.missed && (names[w.key] || WORDS[w.key]));
  const back = missed.filter(w => w.days.size >= 2 && termState(h[w.key]) !== 'missed');
  return { list: missed.filter(w => !back.includes(w)).map(w => ({ ...(names[w.key] || term(w.key)), ...w })).sort((a, b) => b.missed - a.missed || b.missed / b.met - a.missed / a.met || (b.day > a.day ? 1 : -1)), back: back.length };
}

// A round you close halfway isn't a result, but its minutes and words count, and so do the cards you did. Only what you'd already settled: never the marks on the line you left.
const DECIDED = ['react', 'objection', 'ruling']; // the marks on this line are already in
function settled(r) {
  if (r.fight) return wordsOfRun(r);
  const at = r.slips ? [r.lines[r.at - !r.fault]] : (r.lines || []).slice(0, r.at + DECIDED.includes(r.phase)).filter(i => r.missed?.[i]);
  return courtWords(r.now?.n, Object.fromEntries(at.filter(i => i != null).map(i => [i, r.slips || r.missed[i]])));
}
function keepPart(r) {
  const words = settled(r), cards = { ...r.marks, ...lostCards(words) }, at = Date.now(), part = GAMES[r.kind === 'lawyer' ? 'lawyer' : gameOf(r.now || {})] || (r.kind === 'terms' ? 'your cards' : 'a script');
  if (r.phase !== 'end' && Object.keys(cards).length) Store.save('extra-' + at, { type: 'extra', kind: r.kind, day: r.day, min: Math.round(r.sec / 6) / 10, at, cards, part, kept: words.kept });
}

/* Screens ------------------------------------------------------------------ */

const TRICK = { root: 'Where it comes from', apart: 'Keep them apart', trick: 'Memory trick' };
const tip = (name, text) => `<p class="trick"><b>${name}</b> ${esc(text).replace(/\*(.+?)\*/g, '<i lang="es">$1</i>')}</p>`, trickFor = key => TRICKS[key] ? tip(TRICK[TRICKS[key][0]], TRICKS[key][1]) : '';

const SHOWN = 5;
const missedWord = w => `<li><details><summary><b>${esc(w.en)}</b><span lang="es">${esc(w.es)}</span><i>${w.missed} of ${w.met}</i></summary>
  ${button('say', 'Hear it', 'small', w.es)}${WORDS[w.key] ? wordHelp(w.key, 'es') : '<p>You added this one, so there’s no word help for it.</p>'}<p class="count">Last missed ${short(w.day)}, in ${lower(w.where)}.</p></details></li>`;
function missedView(all) {
  const { list, back } = mostMissed(all), words = l => `<ul class="missed">${l.map(missedWord).join('')}</ul>`, rest = list.slice(SHOWN), won = back ? ` You’ve won back ${plural(back, 'other')}.` : '';
  if (!list.length) return `<h2>Words you miss most</h2><p>${back ? `None right now.${won}` : 'They show up here from every game, script and card.'}</p>`;
  return `<h2>Words you miss most</h2><p>${list[0].missed > 1 ? 'Missed, out of the times each came up. Tap one for other ways to say it and a way to remember it.' : 'Each of these got away only once so far, so the order says little yet. Tap one for help with it.'}${won}</p>
  ${words(list.slice(0, SHOWN))}${rest.length ? `<details><summary>${rest.length} more</summary>${words(rest)}</details>` : ''}${button('missed', 'Practise the missed ones', 'plain')}`;
}
