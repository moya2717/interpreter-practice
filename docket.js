// The docket: a fresh case list every time, made around the terms you've missed. Four matters, one question and one answer each.
const MATTERS = 4, setOf = key => +key.split('-')[0], isDocket = r => r.now?.mode === 'docket', docketRuns = all => runs(all).filter(r => r.mode === 'docket');
const setTape = (tapes => n => tapes[n] ||= tape(`docket${n}-${DOCKET.take}.mp3`))({});
DOCKET.title = 'the docket'; DOCKET.tapeOf = id => setTape(setOf(id));

// Two or three terms you owe, if there are that many, then the ones you're still learning, then the ones least heard here.
function dealDocket() {
  const all = docs(), h = termHistory(all), owe = owed(all, midnight()), heard = docketRuns(all).flatMap(r => Object.keys(r.lines)).filter(id => id.endsWith('q')).map(id => id.slice(0, -1));
  const worth = key => (owe.includes(key) ? 4 : 0) + { missed: 2, learning: 1.5, solid: 0, new: .5 }[termState(h[key])] - 2 * heard.filter(k => k === key).length + (heard.includes(key) ? 0 : 1);
  const keys = shuffle(Object.keys(DOCKET.lines).filter(id => id.endsWith('q')).map(id => id.slice(0, -1))).sort((a, b) => worth(b) - worth(a)), picked = [];
  for (const key of keys) if (picked.length < MATTERS && !picked.some(k => setOf(k) === setOf(key)) && (picked.length < MATTERS - 1 || !owe.includes(key))) picked.push(key); // one word a round isn't an old miss, so you can't guess which ones are
  return shuffle(picked).flatMap(key => [`${key}q`, `${key}a`]);
}
function openDocket() {
  const lines = dealDocket(), tool = { t: 'script', n: 'docket', mode: 'docket', pick: 'docket' };
  openGame('The docket', tool, { now: tool, phase: 'meet', lines, at: 0, missed: {}, added: 0, repeats: 0 });
  loadDocket(S.run);
}
function noted(r) { // after your marks: the judge has a word once a matter is over
  const now = r.missed[r.lines[r.at]], clean = !now.length && !r.addedHere, mood = marked(r, clean ? (r.streak || 0) + 1 : 0, now.length); r.clean = (r.clean || 0) + clean;
  r.reply = null; if (r.at % 2) answerBack(r, 'Judge', !clean || r.missed[r.lines[r.at - 1]]?.length ? 'miss' : mood);
}
const loadDocket = r => r.lines.forEach(id => DOCKET.tapeOf(id).load());
const docketTop = r => `<p class="count">Matter ${Math.floor(r.at / 2) + 1} of ${r.lines.length / 2}. ${r.at % 2 ? 'The answer, in Spanish' : 'The court, in English'}.</p>${onPage(r)}`;

function docketMeet(r) {
  const tapes = r.lines.map(DOCKET.tapeOf), failed = tapes.some(t => t.state === 'failed'), ready = failed || tapes.every(t => t.sound), best = docketRuns(docs()).at(-1), s = best && scoreRun(best);
  return `<p class="count">District court, this morning</p><h1>The docket</h1>${benchScene(r)}
    <p>Four matters, each with a question in English and an answer in Spanish. The list is new every time, and it’s built around court terms that you’ve missed or haven’t met much.</p>
    <p class="note">${s ? `Last time you kept ${s.of - s.lost} of ${s.of} details. ` : ''}Some words are here because they got away before. I’ll tell you which at the end.</p>
    <div class="foot">${failed ? '<p>The voices didn’t download, so your phone’s own voice will read. It needs silent mode off.</p>' : ''}${ready ? `<div class="two">${button('docket', 'Another list', 'plain')}${button('begin', 'Call the first', 'main')}</div>` : '<p role="status">Getting the voices…</p>'}</div>`;
}
const GAVEL = '<svg viewBox="0 0 120 120" aria-hidden="true"><g transform="rotate(-32 60 50)"><rect class="wood" x="38" y="22" width="44" height="26" rx="5"/><rect class="band" x="33" y="20" width="8" height="30" rx="4"/><rect class="band" x="79" y="20" width="8" height="30" rx="4"/><rect class="wood" x="56" y="48" width="8" height="52" rx="4"/></g><rect class="band" x="14" y="98" width="56" height="10" rx="5"/></svg>';
const docketEnd = x => { const s = scoreRun(x); return `${benchLast(x)}${says(S.run, 74)}<h1>Court is adjourned.</h1>${outcome(s)}<p>And ${x.kept.length} of ${x.kept.length + x.dropped.length} court terms.</p>${workOn(worstOf(x))}${wonBack(x)}
  ${endFoot(button('docket', 'A new list', 'main'))}`; };
const docketActs = { docket: openDocket };
