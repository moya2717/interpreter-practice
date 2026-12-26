// The rally: a sentence comes over the net, you interpret it, and it comes back one detail longer. It trains your memory for consecutive.
// Lose a detail and you hear the same sentence once more, like a second serve. Lose one again and the rally is over.
const joined = (pieces, end) => pieces.join(' ').replace(/ (?=,)/g, '').replace(/^[ ,]+|[ ,]+$/g, '') + end;
// Four players, each a level of their own. Every rally belongs to one of them, so old rallies count for them too. speed: how much faster their sentence plays.
const PLAYERS = [
  { id: 'lobb', name: 'Pops Lobb', face: 'Lobb', level: 'easy', about: 'Everyday stories, with few numbers.', rallies: ['busstop', 'noise', 'scar'], shirt: '#2f9e5f', hair: '#e8ecf5', skin: '#e3b08c', color: '#9dff8a', dark: '#06291a' },
  { id: 'dina', name: 'Dina Drive', face: 'Dina', level: 'medium', about: 'Names, dates and amounts.', rallies: ['caller', 'nurse', 'porch', 'beers'], shirt: '#0f8fd8', hair: '#3a2470', skin: '#a8683f', color: '#35c2ff', dark: '#04223c' },
  { id: 'flash', name: 'Flash Volley', face: 'Flash', level: 'medium', about: 'The same length, spoken faster.', rallies: ['snake', 'wages', 'heat'], speed: 1.2, shirt: '#ff8a1f', hair: '#16101f', skin: '#6f4630', color: '#ffc83d', dark: '#331800' },
  { id: 'slam', name: 'Judge Slam', face: 'Slam', level: 'hard', about: 'Long sentences full of legal words.', rallies: ['order', 'drills', 'breath', 'parking'], shirt: '#c81e63', hair: '#7a2440', skin: '#f0c9ae', color: '#ff4d8d', dark: '#2c0618' },
];
const playerOf = rally => PLAYERS.find(p => p.rallies.includes(rally)), against = (plays, player) => plays.filter(p => playerOf(p.n) === player);
for (const r of RALLIES) { // every step is a line of its own, so the marks, the word help and your progress work as in the scripts
  r.lines = r.heard.map((_, n) => [r.who, joined(r.heard.slice(0, n + 1), r.end)]);
  r.answers = r.said.map((_, n) => joined(r.said.slice(0, n + 1), r.end)); r.tape = tape(r.file);
}
const isRally = r => r.now?.mode === 'rally', rallyRuns = all => runs(all).filter(r => r.mode === 'rally'), longest = plays => Math.max(0, ...plays.map(p => p.row));

// The least played rally of a player comes next, and the language changes from one to the next.
function nextRally(player) {
  const own = RALLIES.filter(r => player.rallies.includes(r.id)), plays = rallyRuns(docs()), last = scriptOf(S.run?.now?.n || plays.at(-1)?.n), times = r => plays.filter(p => p.n === r.id).length, pull = pulling();
  return shuffle(own.filter(r => r !== last)).sort((a, b) => times(a) + (a.who === last?.who) / 2 - pull(a.id) - times(b) - (b.who === last?.who) / 2 + pull(b.id))[0];
}
// Up next: whoever has a word you missed, then the first player you haven't met, then the one you've met least.
function nextPlayer() { const plays = rallyRuns(docs()), pull = pulling(), due = p => against(plays, p).length - PULL * p.rallies.some(id => pull(id)); return [...PLAYERS].sort((a, b) => due(a) - due(b))[0]; }
function rallyPick() {
  const plays = rallyRuns(docs()), next = nextPlayer(), best = p => longest(against(plays, p));
  return pickView('The rally', plays.length ? `Your longest is ${plural(longest(plays), 'detail')} in one breath. Pick anyone.` : 'One sentence, and it grows by a detail every time you keep it all. Pick anyone.', button('player', `Play ${next.name}`, 'main', next.id),
    PLAYERS.map(p => pickCard({ act: 'player', arg: p.id, art: face(cast(p.face)), color: p.color, dark: p.dark, level: p.level, name: p.name, line: p.about, note: against(plays, p).length ? `Your best: ${plural(best(p), 'detail')}` : '', next: p === next })));
}
function openRally(id) {
  const rally = nextRally(PLAYERS.find(p => p.id === id)), tool = { t: 'script', n: rally.id, mode: 'rally', pick: 'all' };
  openGame('The rally', tool, { ...openTool(tool), phase: 'meet', slips: [], before: longest(rallyRuns(docs())) });
  rally.tape.load();
}
const returnLabel = r => r.missed[r.lines[r.at]]?.length || changed(r) ? r.fault ? 'End the rally' : 'Try it once more' : r.at + 1 === r.lines.length ? 'Finish' : 'Kept it all, make it longer';
function returned() { // after your marks: a longer sentence, a second serve, or the end
  const r = S.run, i = r.lines[r.at], lost = r.missed[i] ||= [], clean = !lost.length && !changed(r);
  r.slips = [...new Set([...r.slips, ...lost])];
  const more = clean ? r.at + 1 < r.lines.length : !r.fault, foe = playerOf(r.now.n).id, mood = marked(r, clean ? (r.streak || 0) + 1 : 0, lost.length); if (more) answerBack(r, foe, mood === 'bad' ? 'miss' : mood);
  if (clean && more) { r.fault = false; return nextLine(); }
  if (more) { r.added += r.addedHere ? 1 : 0; Recorder.clear(); go({ run: { ...r, fault: true, phase: 'hear', ...UNANSWERED, ...carried(r), missed: {}, wrong: {} } }); return play(); }
  const lines = { [i]: r.slips }, words = courtWords(r.now.n, lines); r.marks = lostCards(words);
  finishTool({ t: 'script', n: r.now.n, mode: 'rally', pick: 'all', lines, row: clean ? details(r.now.n, i).length : r.at && details(r.now.n, i - 1).length, added: r.added + (r.addedHere ? 1 : 0), repeats: r.repeats, ...words }); lastWord(foe, clean ? 'won' : 'out');
}

/* Screens ------------------------------------------------------------------ */

const NET = '<svg viewBox="0 0 120 120" aria-hidden="true"><path class="net" d="M14 96H106M60 96V58M60 58H60"/><path class="mesh" d="M54 60h12v34H54zM54 68h12M54 76h12M54 85h12M60 60v34"/><path class="arc" d="M18 84Q38 8 60 40T104 62"/><circle class="ball" cx="104" cy="62" r="9"/></svg>';
const portrait = foe => face(cast(foe.face)).replace('class="face', 'class="speaks face');
const rallyTop = r => `<p class="count">${esc(scriptOf(r.now.n).title)}. ${plural(details(r.now.n, r.lines[r.at]).length, 'detail')}${r.fault ? ', second try' : ''}.</p>`;
const beads = (n, of) => `<div class="meter" role="img" aria-label="${n} of ${of} details"><b>Details</b>${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'lit' : ''}" style="--i:${i}"></i>`).join('')}</div>`;

function rallyView(r) {
  const rally = scriptOf(r.now.n), foe = playerOf(rally.id), into = rally.who === 'Q' ? 'Spanish' : 'English', full = rallySize(rally);
  if (r.phase === 'meet') return `<p class="count">${foe.name} serves. ${esc(rally.name)}, in ${rally.who === 'Q' ? 'English' : 'Spanish'}</p><h1>${esc(rally.title)}</h1>${rallyScene(r)}
    <p>Interpret the sentence into ${into}, without notes. Every time you keep it all, it comes back with one more detail. Lose something and you get one more try at that sentence.</p>
    <p class="note">${r.before ? `Your longest is ${plural(r.before, 'detail')} in one breath.` : `It starts with two details and can grow to ${full}.`} As on the exam, you get two repeats in all.</p>
    <div class="foot">${rally.tape.state === 'failed' ? '<p>The voice didn’t download, so your phone’s own voice will read. It needs silent mode off.</p>' : ''}${rally.tape.sound || rally.tape.state === 'failed' ? `<div class="two">${button('player', 'Another one', 'plain', foe.id)}${button('begin', 'Serve', 'main')}</div>` : '<p role="status">Getting the voice…</p>'}</div>`;
  return `${rallyTop(r)}${onPage(r)}<div class="card hear">${rallyScene(r)}${says(r, 0, portrait(foe))}
      ${button('play', !r.heard ? 'Play the sentence' : r.repeats < 2 ? `Repeat, ${2 - r.repeats} left` : 'No repeats left', `play ${rally.who === 'Q' ? 'en' : 'es'}`)}
      <p class="big">${r.fault ? `Once more, the same sentence. All of it, into ${into}.` : `Interpret it into ${into}, without notes.`}</p>
      ${answerTools(r)}
    </div><div class="foot">${hearing(r) ? '' : button('reveal', 'Show the answer', r.heard && !byVoice() ? 'main' : 'plain')}</div>`;
}
function rallyEnd(x) {
  const rally = scriptOf(x.n), [[i, lost]] = Object.entries(x.lines), whole = x.row === details(x.n, rally.lines.length - 1).length, before = longest(rallyRuns(docs()).slice(0, -1)), kind = lost.length && details(x.n, i)[lost.at(-1)].kind;
  return `${rallyLast(x)}${says(S.run, 0, portrait(playerOf(x.n)))}<h1>${whole ? 'You kept the whole sentence.' : x.row ? `${plural(x.row, 'detail')} in one breath.` : 'Out on the serve.'}</h1><p>${x.row > before ? before ? `A new best. It was ${before}.` : 'That’s the one to beat.' : `Your best is ${before}.`}${kind ? ` ${KINDS[kind].name} got away this time. Picture the scene while you listen, then tell what you see.` : ''}</p>
  ${bothSides(x.n, i, lost)}
  ${wonBack(x)}
  ${endFoot(button('player', 'Next rally', 'main', playerOf(x.n).id))}`;
}
const rallyActs = { rally: () => go({ run: null, tab: 'games', pick: 'rally' }), player: openRally, returned };
