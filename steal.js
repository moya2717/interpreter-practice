// Steal the point: a rival interprets the line and changes exactly one thing. Catch it and the point is yours. It trains you to check a rendition against the original.
for (const m of MATCHES) m.tape = tape(m.file); // each recording holds the line and then the rival's version of it
const RIVAL = 'Mr. Quill', isSteal = r => r.now?.mode === 'steal', stealRuns = all => runs(all).filter(r => r.t === 'steal'), pointsIn = plays => plays.flatMap(p => p.points.map(x => ({ n: p.n, ...x })));
const caught = points => points.filter(p => p.caught).length;

function openSteal() {
  const plays = stealRuns(docs()), times = m => plays.filter(p => p.n === m.id).length, last = S.run?.now?.n || plays.at(-1)?.n, pull = pulling();
  const match = shuffle(MATCHES.filter(m => m.id !== last)).sort((a, b) => times(a) - pull(a.id) - times(b) + pull(b.id))[0], tool = { t: 'script', n: match.id, mode: 'steal', pick: 'all' };
  go({ run: { day: iso(), i: null, kind: 'drill', name: 'Steal the point', sec: 0, results: [], tools: [tool], tool: 0, ...openTool(tool), phase: 'meet', points: [] } });
  match.tape.load();
}
const errorAt = r => scriptOf(r.now.n).errors[r.at];
function claim() {
  const r = S.run; if (r.guess == null) return say('Tap the words the rival changed first.');
  Voice.hush(); r.points.push({ i: r.at, k: errorAt(r).k, caught: r.guess === errorAt(r).k }); r.phase = 'point'; go({});
}
function nextPoint() {
  const r = S.run, id = r.now.n;
  if (r.at + 1 < r.lines.length) { go({ run: { ...r, at: r.at + 1, phase: 'hear', heard: false, guess: null } }); return play(); }
  const terms = r.points.map(p => ({ key: details(id, p.i)[p.k].term, caught: p.caught })).filter(t => t.key), words = { kept: terms.filter(t => t.caught).map(t => t.key), dropped: terms.filter(t => !t.caught).map(t => t.key) };
  r.marks = lostCards(words); finishTool({ t: 'steal', n: id, points: r.points, repeats: r.repeats, ...words });
}

/* Screens ------------------------------------------------------------------ */

const board = points => `<div class="score" role="img" aria-label="You ${caught(points)}, ${RIVAL} ${points.length - caught(points)}"><span>You <b>${caught(points)}</b></span><span><b>${points.length - caught(points)}</b> ${RIVAL}</span></div>`;

function stealView(r) {
  const match = scriptOf(r.now.n), { who, answer } = lineOf(match.id, r.at), error = errorAt(r), [from, to] = who === 'Q' ? ['English', 'Spanish'] : ['Spanish', 'English'], lang = who === 'Q' ? 'es' : 'en', offline = match.tape.state === 'failed';
  if (r.phase === 'meet') return `<p class="count">${esc(match.place)}</p><h1>${esc(match.title)}</h1>${duelScene(r)}
    <p>${RIVAL} is fast, polished and wrong once in every line. You hear what was said, then ${RIVAL}’s version. Tap the one thing that changed and the point is yours. Miss it and ${RIVAL} keeps it.</p>
    <p class="note">Five lines, and three points win. You get two repeats in all.</p>
    <div class="foot">${offline ? `<p>The voices didn’t download, so your phone reads the line and you read ${RIVAL}’s version. It needs silent mode off.</p>` : ''}${match.tape.sound || offline ? `<div class="two">${button('steal', 'Another match', 'plain')}${button('begin', 'Play', 'main')}</div>` : '<p role="status">Getting the voices…</p>'}</div>`;
  const top = `<p class="count">Line ${r.at + 1} of ${r.lines.length}. From ${from} into ${to}.</p>${board(r.points)}`;
  if (r.phase === 'hear') return `${top}<div class="card hear">${duelScene(r)}${button('play', !r.heard ? 'Play both' : r.repeats < 2 ? `Repeat, ${2 - r.repeats} left` : 'No repeats left', `play ${who === 'Q' ? 'en' : 'es'}`)}
      <p class="big">First the line, then ${RIVAL}’s version. What changed?</p></div><div class="foot">${button('phase', 'I heard it', r.heard ? 'main' : 'plain', 'choose')}</div>`;
  if (r.phase === 'choose') return `${top}<p>${RIVAL} said this. Tap the words that changed the meaning.</p>
    <p class="big line" lang="${lang}">${answerParts(answer).map(p => p.versions ? `<span class="key guess" role="button" tabindex="0" aria-pressed="${r.guess === p.k}" data-do="guess" data-arg="${p.k}">${esc(p.k === error.k ? error.says : p.text)}</span>` : esc(p.text)).join('')}</p>
    <div class="foot">${button('claim', 'That’s the one', r.guess == null ? 'plain' : 'main')}</div>`;
  const got = r.points.at(-1).caught, parts = answerParts(answer), [right, ...others] = parts.find(p => p.k === error.k).versions, or = v => `<b lang="${lang}">${esc(v)}</b>`;
  return `${top}${duelScene(r)}<h1>${got ? 'Point stolen.' : `${RIVAL} keeps it.`}</h1><p>${esc(error.why)}</p>${bothSides(match.id, r.at, [error.k], error.says)}
    <p>It should be ${or(right)}${others.length ? `, and ${others.map(or).join(', ')} would be right too` : ''}.</p>${details(match.id, r.at)[error.k].term ? lineHelp(match.id, r.at, parts, [error.k], lang) : ''}
    <div class="foot">${button('nextpoint', r.at + 1 === r.lines.length ? 'See the score' : 'Next line', 'main')}</div>`;
}
function stealEnd(x) {
  const mine = caught(x.points), won = mine > x.points.length / 2, missed = [...new Set(x.points.filter(p => !p.caught).map(p => details(x.n, p.i)[p.k].kind))];
  return `${duelLast(x)}<h1>${won ? `You beat ${RIVAL}, ${mine} to ${x.points.length - mine}.` : `${RIVAL} wins, ${x.points.length - mine} to ${mine}.`}</h1>${board(x.points)}
  <p>${missed.length ? `What got past you: ${missed.map(k => lower(KINDS[k].name)).join('; ')}. Listen for ${missed.length > 1 ? 'those' : 'that'} when you check yourself too.` : 'Nothing got past you.'}</p>${wonBack(x)}
  <div class="foot"><div class="two">${button('leave', 'Finish', 'plain')}${button('steal', won ? 'Next match' : 'Rematch', 'main')}</div></div>`;
}
function stealStats(all) {
  const plays = stealRuns(all), points = pointsIn(plays), into = who => points.filter(p => lineOf(p.n, p.i)?.who === who), row = (name, list) => list.length ? `<li><b>${name}</b>${bar([[caught(list), 'a']], list.length)}<i>${caught(list)} of ${list.length}</i></li>` : '';
  return plays.length ? `<h2>Steal the point</h2><p>Errors you caught, in ${plural(plays.length, 'match', 'matches')}.</p><ul class="rows">${row('Into Spanish', into('Q'))}${row('Into English', into('A'))}</ul>` : '';
}
const stealActs = { steal: openSteal, claim, nextpoint: nextPoint, guess(k) { S.run.guess = +k; keep(); draw(); } };
