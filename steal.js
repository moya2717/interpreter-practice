// Steal the point: a five-round fight against the evil version of yourself. In the odd rounds he interprets the line and changes one thing, and you catch it.
// In the even rounds you interpret, and he corrects you. Sometimes he's right, and sometimes he's bluffing. Both train you to check a rendition against the original.
for (const m of MATCHES) m.tape = tape(m.file); // each recording holds the line and then the rival's version of it. A cut's last number is where the line itself ends
const ROUNDS = 5, CALLS = 3, ENOUGH = 3, SWEEPS = 2;
const rival = () => Local.get('rival') || 'Evil You', him = () => esc(rival()); // the name you give him stays on your phone
const lineOnly = ([from, , end]) => [from, end];
const isSteal = r => r.now?.mode === 'steal', defends = n => n % 2 === 1, defending = r => defends(r.round), stealRuns = all => runs(all).filter(r => r.t === 'steal');
const wins = calls => calls.filter(c => c.won).length, tookRound = calls => wins(calls) > calls.length / 2;

// Before the fights, a match was five lines to catch. Those still count for the errors you've caught.
const fightsIn = plays => plays.filter(p => p.rounds), matchesIn = plays => plays.filter(p => p.points), callsOf = (p, defend) => (p.rounds || []).filter((_, n) => defends(n) === defend).flatMap(({ n, calls }) => calls.map(c => ({ n, ...c })));
const pointsIn = plays => plays.flatMap(p => p.points ? p.points.map(c => ({ n: p.n, i: c.i, k: c.k, won: c.caught })) : callsOf(p, false));
const against = plays => { const won = fightsIn(plays).filter(p => p.end.won).length; return [won, fightsIn(plays).length - won]; };

/* The fight ------------------ */

// Five different cases, three lines from each: the ones you've met least, and sooner if they hide a word you missed.
function openSteal() {
  const plays = stealRuns(docs()), met = [...pointsIn(plays), ...plays.flatMap(p => callsOf(p, true))], pull = pulling(), times = (n, i) => met.filter(c => c.n === n && (i == null || c.i === i)).length;
  const fight = shuffle([...MATCHES]).sort((a, b) => times(a.id) - pull(a.id) * CALLS - times(b.id) + pull(b.id) * CALLS).slice(0, ROUNDS).map(m => ({ n: m.id, lines: shuffle(m.lines.map((_, i) => i)).sort((a, b) => times(m.id, a) - times(m.id, b)).slice(0, CALLS).sort(), calls: [] }));
  const tool = { t: 'script', n: fight[0].n, mode: 'steal', pick: 'all' };
  go({ run: { day: iso(), i: null, kind: 'drill', name: 'Steal the point', sec: 0, results: [], tools: [tool], tool: 0, ...openTool(tool), phase: 'meet', fight, round: 0, lines: fight[0].lines } });
  loadRound(S.run);
}
const loadRound = r => r.fight.slice(r.round, r.round + 2).forEach(({ n }) => scriptOf(n).tape.load()); // the next one is ready before you get there
const errorAt = r => scriptOf(r.now.n).errors[r.lines[r.at]], versionsOf = (n, i, k) => answerParts(lineOf(n, i).answer).find(p => p.k === k).versions;

// What he says you got wrong. A real miss that your phone is sure of comes with the right word. Anything else is a bluff, and the word he offers is always wrong.
// Without voice answers he can't know what you said, so he picks a detail and it's your own marks that settle it.
function claimOf(r) {
  if (r.claim) return r.claim;
  const i = r.lines[r.at], error = errorAt(r), missed = (r.missed[i] || []).filter(k => r.marked?.[k] === 'lost'), legal = missed.filter(k => details(r.now.n, i)[k].term);
  const from = r.said ? legal.length ? legal : missed : details(r.now.n, i).map((_, k) => k), real = from.length && Math.random() < (r.said ? .7 : .5), k = real ? shuffle([...from])[0] : error.k;
  r.claim = { k, real: !!real, says: real ? versionsOf(r.now.n, i, k)[0] : error.says }; keep(); return r.claim;
}
const missedIt = r => (r.missed[r.lines[r.at]] || []).includes(claimOf(r).k);
function callNow(r) { // the call on screen, or none yet. In his rounds it follows your marks, so changing a mark can change who gets the point
  const i = r.lines[r.at]; if (!defending(r)) return r.phase === 'point' ? { i, k: errorAt(r).k, won: r.guess === errorAt(r).k } : null;
  if (r.stood == null) return null; const { k, real, says } = claimOf(r); return { i, k, real, stood: r.stood, says, won: real && missedIt(r) ? !r.stood : r.stood };
}
const callsSoFar = r => [...r.fight[r.round].calls, callNow(r)].filter(Boolean);

function nextCall() {
  const r = S.run, round = r.fight[r.round]; round.calls.push(callNow(r)); round.missed = r.missed; Recorder.clear();
  if (r.at + 1 === r.lines.length) { r.phase = 'card'; r.stood = r.claim = null; loadRound({ ...r, round: Math.min(r.round + 1, ROUNDS - 1) }); return go({}); }
  startLine({ at: r.at + 1 });
}
function nextRound() {
  const r = S.run, round = r.round + 1, { n, lines } = r.fight[round]; r.hidden = [...r.hidden || [], ...hiding()(n, lines)];
  startLine({ round, now: { ...r.now, n }, lines, at: 0, missed: {}, repeats: 0 });
}
function startLine(change) { go({ run: { ...S.run, phase: 'hear', heard: false, guess: null, claim: null, stood: null, said: '', silent: '', sure: false, marked: null, check: false, dictate: false, consent: false, addedHere: false, ...change } }); play(); }

const points = calls => [[8, 10], [9, 10], [10, 9], [10, 8]][wins(calls)];
const HOLDS = { l: 'Rear naked choke', m: 'Triangle choke', n: 'Armbar', h: 'Guillotine choke', t: 'Kimura', p: 'Americana' }; // which one goes by the kind of detail it came down to
// Sweeping two rounds where you catch him is a knockout, and both rounds where he corrects you is a submission. Otherwise it's a decision, for the first to win three.
function ending(rounds) {
  const kindOf = ({ n, calls: [c] }) => details(n, c.i)[c.k].kind, swept = (won, defend) => rounds.filter((r, n) => defends(n) === defend && r.calls.every(c => c.won === won));
  for (const won of [true, false]) {
    if (swept(won, false).length >= SWEEPS) return { won, how: 'knockout' };
    if (swept(won, true).length >= SWEEPS) return { won, how: 'submission', hold: HOLDS[kindOf(swept(won, true).at(-1))] };
    if (rounds.filter(r => tookRound(r.calls) === won).length >= ENOUGH) return { won, how: 'decision' };
  }
}
const fought = r => r.fight.filter(x => x.calls.length === CALLS);
function fightWords(rounds) { // a term you caught or kept stays with you, and one that got past you drops
  const all = rounds.flatMap(({ n, calls, missed }, at) => defends(at) ? (w => [...w.kept.map(key => [key, true]), ...w.dropped.map(key => [key, false])])(courtWords(n, missed || {})) : calls.map(c => [details(n, c.i)[c.k].term, c.won])).filter(([key]) => key), dropped = [...new Set(all.filter(([, won]) => !won).map(([key]) => key))];
  return { kept: [...new Set(all.map(([key]) => key))].filter(key => !dropped.includes(key)), dropped };
}
const wordsOfRun = r => fightWords(r.fight.slice(0, r.round + 1).map((x, n) => n === r.round && x.calls.length < CALLS ? { ...x, calls: callsSoFar(r), missed: r.stood == null ? x.missed : r.missed } : x));
function endFight() {
  const r = S.run, rounds = fought(r), words = fightWords(rounds);
  r.marks = lostCards(words); finishTool({ t: 'steal', n: rounds[0].n, rounds: rounds.map(({ n, calls }) => ({ n, calls })), end: ending(rounds), ...words });
}

/* What he says ------------------ */

const TAUNTS = {
  meet: ['I’m you, minus the studying.', 'I know every word you skip.', 'You practise. I improvise.', 'Only one of us passes in February.'],
  got: ['Lucky ears.', 'I let you have that one.', 'Fine. You studied.', 'That was my favorite mistake.', 'Do that again. I dare you.'],
  lost: ['It sounded like you, didn’t it?', 'On the record now. In your voice.', 'I know exactly where you stop listening.', 'You’d have said it too, last month.', 'Tired already? I’m not.'],
  won: ['You got better. How annoying.', 'I’ll be back. I live here.', 'Same mirror, tomorrow?'],
  beat: ['Every shortcut you ever took, in one fight.', 'Same headset. Better liar.', 'Go on, study. I’ll wait.'],
};
const CUTS = [w => `It’s ${w}. Do keep up.`, w => `The words are ${w}. You knew that once.`, w => `Correction: ${w}. You’re welcome.`, w => `I’d have said ${w}. And I’m you.`, w => `Let the record show ${w}.`];
const oneOf = (list, r) => list[((r.round || 0) * 3 + (r.at || 0) + (r.fight?.[0].lines[0] || 0)) % list.length], taunt = (mood, r) => `<p class="taunt">“${oneOf(TAUNTS[mood], r)}”</p>`; // the same line for as long as you're on this screen

/* Screens ------------------ */

const ROUND = n => defends(n) ? 'Hold your ground' : 'Catch him';
const board = calls => `<div class="score" role="img" aria-label="You ${wins(calls)}, ${him()} ${calls.length - wins(calls)}"><span>You <b>${wins(calls)}</b></span><span><b>${calls.length - wins(calls)}</b> ${him()}</span></div>`;
const scorecard = rounds => `<table class="card-table"><tr><th>Round</th><th>You</th><th>${him()}</th></tr>${each(ROUNDS, n => { const [a, b] = rounds[n] ? points(rounds[n].calls) : ['', '']; return rounds[n] || rounds.length < ROUNDS && !ending(rounds) ? `<tr><td>${n + 1}. ${ROUND(n)}</td><td class="${a > b ? 'won' : ''}">${a}</td><td class="${b > a ? 'won' : ''}">${b}</td></tr>` : ''; })}</table>`;
const fightTop = r => `<p class="count">Round ${r.round + 1} of ${ROUNDS}, call ${r.at + 1} of ${CALLS}. ${ROUND(r.round)}.</p>${board(callsSoFar(r))}`;
const rules = () => `<p><b>Rounds 1, 3 and 5:</b> ${him()} interprets and changes one thing. Tap it.</p><p><b>Rounds 2 and 4:</b> you interpret, and he corrects you. He may be right, or bluffing.</p>
  <details><summary>How a fight ends</summary><p>Three calls a round. Win two and it’s 10-9 to you. Win all three and it’s 10-8.</p><p><b>Knockout:</b> win every call in two of the rounds where you catch him.</p><p><b>Submission:</b> win every call in both rounds where he corrects you.</p><p><b>Decision:</b> the first to win three rounds.</p><p>He can finish you the same ways. You get two repeats a round.</p></details>`;

const nameForm = () => Local.get('rival') && !S.renaming ? button('rename', 'Rename your rival', 'quiet') : `<div class="form"><label for="rival">Name your rival. It stays on this phone.</label><input id="rival" maxlength="24" autocomplete="off" placeholder="Evil You" value="${esc(S.form.rival ?? Local.get('rival') ?? '')}">${button('named', 'Save the name', 'plain')}</div>`;

function stealView(r) {
  const { who, answer } = lineOf(r.now.n, r.lines[r.at]), error = errorAt(r), match = scriptOf(r.now.n), [from, to] = who === 'Q' ? ['English', 'Spanish'] : ['Spanish', 'English'], lang = who === 'Q' ? 'es' : 'en', offline = match.tape.state === 'failed';
  const ready = (label, act) => match.tape.sound || offline ? button(act, label, 'main') : '<p role="status">Getting the voices…</p>', noVoices = offline ? `<p>The voices didn’t download, so your phone reads the line and you read ${him()}’s version. It needs silent mode off.</p>` : '';
  if (r.phase === 'meet') { const [won, lost] = against(stealRuns(docs())); return `<p class="count">${won + lost ? `You against ${him()}: ${won}-${lost}` : 'Your first fight'}</p><h1>${him()}</h1>${duelScene(r)}${taunt('meet', r)}${rules()}${nameForm()}<div class="foot">${noVoices}${ready('Fight', 'begin')}</div>`; }
  if (r.phase === 'card') return cardView(r);
  const top = fightTop(r);
  if (r.phase === 'hear') return `${top}<div class="card hear">${duelScene(r)}${button('play', !r.heard ? defending(r) ? 'Play the line' : 'Play both' : r.repeats < 2 ? `Repeat, ${2 - r.repeats} left` : 'No repeats left', `play ${who === 'Q' ? 'en' : 'es'}`)}
      <p class="big">${defending(r) ? `Interpret it into ${to}. ${him()} is listening.` : `First the line in ${from}, then ${him()}’s version. What changed?`}</p>${defending(r) ? answerTools(r) : ''}</div>
      <div class="foot">${noVoices && r.at === 0 ? noVoices : ''}${!defending(r) ? button('phase', 'I heard it', r.heard ? 'main' : 'plain', 'choose') : hearing(r) ? '' : button('reveal', 'I’ve interpreted it', r.heard && !listening() ? 'main' : 'plain')}</div>`;
  if (r.phase === 'choose') return `${top}<p>${him()} said this. Tap the words that changed the meaning.</p>
    <p class="big line" lang="${lang}">${answerParts(answer).map(p => p.versions ? `<span class="key guess" role="button" tabindex="0" aria-pressed="${r.guess === p.k}" data-do="guess" data-arg="${p.k}">${esc(p.k === error.k ? error.says : p.text)}</span>` : esc(p.text)).join('')}</p>
    <div class="foot">${button('claim', 'That’s the one', r.guess == null ? 'plain' : 'main')}</div>`;
  if (r.phase === 'point') return pointView(r, match, error, answerParts(answer), lang);
  return challengeView(r, lang);
}
function pointView(r, match, error, parts, lang) {
  const i = r.lines[r.at], { won } = callNow(r), own = details(match.id, i)[error.k], [right, ...others] = parts.find(p => p.k === error.k).versions, row = detailRow({ p: { k: error.k, text: right, versions: [right, ...others] }, from: own.text, mine: error.says, whose: him(), why: esc(error.why), key: own.term, lang });
  return `${fightTop(r)}${duelScene(r)}<h1>${won ? 'Point stolen.' : `${him()} keeps it.`}</h1>${taunt(won ? 'got' : 'lost', r)}${bothSides(match.id, i, [error.k])}<ul class="compare">${won ? row.replace('class="gone"', 'class="kept"').replace(sign('lost'), sign('heard')) : row}</ul>
    <div class="foot">${nextButton(r)}</div>`;
}
// He names one detail and what he says it should have been. Nothing here says whether he's right.
function challengeView(r, lang) {
  const i = r.lines[r.at], { k, says } = claimOf(r), parts = target(r, r.now).parts, mine = r.said && yourWords(r, parts, k, lang), word = `<b lang="${lang}">${esc(says)}</b>`;
  return `${fightTop(r)}${duelScene(r)}<h1>${him()} objects.</h1><p>For “${esc(details(r.now.n, i)[k].text)}”${mine ? `, you said <b lang="${lang}">${esc(mine)}</b>` : ''}.</p><p class="big">“${oneOf(CUTS, r)(word)}”</p>
    <p>Is he right, or bluffing?</p><div class="foot"><div class="two">${button('call', 'Take his word', 'main', '')}${button('call', 'Stand by mine', 'main', 1)}</div></div>`;
}
// Above your marks once you've made the call: who was right, and why.
function rulingOn(r) {
  const { won, real, stood, says } = callNow(r), lang = target(r, r.now).lang, word = `<b lang="${lang}">${esc(says)}</b>`, missed = missedIt(r);
  const head = !real ? stood ? 'He was bluffing.' : 'He was bluffing, and you gave in.' : missed ? stood ? 'He had you there.' : 'He was right, and you took it.' : stood ? 'You had it all along.' : 'You had it right, and gave in.';
  const why = !real ? esc(errorAt(r).why) + (stood && missed ? ' His word was wrong, but yours needs work too.' : '') : missed ? `${word} is right, and that detail got lost.` : `${word} is right, and so was yours.`;
  return `${duelScene(r)}<h1>${head}</h1>${taunt(won ? 'got' : 'lost', r)}<p>${why}</p>${real && !r.said ? '<p class="note">I can’t hear you with voice answers off, so your own marks decide this one. Tap the detail below if you missed it.</p>' : ''}<h3>What you interpreted</h3>`;
}
const nextButton = r => button('nextcall', r.at + 1 === r.lines.length ? 'See the scorecard' : 'Next call', 'main');
function cardView(r) {
  const rounds = fought(r), calls = rounds.at(-1).calls, end = ending(rounds), won = tookRound(calls), [a, b] = points(calls), next = r.round + 1, tape = !end && scriptOf(r.fight[next].n).tape, ready = end || tape.sound || tape.state === 'failed';
  const close = !end && (swept => swept ? `<p class="note">${swept}</p>` : '')([[true, false, `One more clean round like that and it’s a knockout.`], [true, true, 'Win all three when he corrects you again, and he taps.'], [false, false, `Careful. If ${him()} takes every call in another of those, you’re knocked out.`], [false, true, 'Careful. Lose all three when he corrects you again, and you tap.']].find(([w, d]) => defends(r.round) === d && calls.every(c => c.won === w) && r.fight.slice(next).some((_, n) => defends(next + n) === d))?.[2]);
  return `<p class="count">Round ${r.round + 1} of ${ROUNDS}</p>${duelScene(r)}<h1>${won ? 'Your round' : `${him()}’s round`}, ${won ? `${a}-${b}` : `${b}-${a}`}.</h1>${end ? '' : taunt(won ? 'got' : 'lost', r)}${scorecard(rounds)}${close || ''}
    <div class="foot">${!ready ? '<p role="status">Getting the voices…</p>' : end ? button('endfight', 'See how it ended', 'main') : `<p>Next: ${defends(next) ? `you interpret, and ${him()} corrects you.` : 'he interprets, and you catch him.'}</p>${button('nextround', `Round ${next + 1}`, 'main')}`}</div>`;
}

function gotPast({ n, i, k, stood, real }, defend) { // one call you lost, and the words to take with you
  const { who } = lineOf(n, i), lang = who === 'Q' ? 'es' : 'en'; return `<li><b>${esc(details(n, i)[k].text)}</b><span lang="${lang}">${esc(versionsOf(n, i, k)[0])}</span>${defend ? `<i>${real ? stood ? 'He was right' : 'You had it' : 'He was bluffing'}</i>` : ''}</li>`;
}
function stealEnd(x) {
  if (!x.rounds) return `<h1>You caught ${x.points.filter(p => p.caught).length} of ${x.points.length}.</h1><div class="foot">${button('leave', 'Finish', 'main')}</div>`;
  const { won, how, hold } = x.end, [w, l] = against(stealRuns(docs())), lost = x.rounds.flatMap(({ n, calls }, at) => calls.filter(c => !c.won).map(c => gotPast({ n, ...c }, defends(at)))), rounds = x.rounds.map(r => tookRound(r.calls)), total = x.rounds.map(r => points(r.calls)).reduce(([a, b], [c, d]) => [a + c, b + d], [0, 0]);
  return `${duel({ rounds, state: won ? 'won' : 'beat', moving: true })}<h1>${won ? 'You win' : `${him()} wins`} by ${how}.</h1><p class="big">${how === 'decision' ? `${Math.max(...total)}-${Math.min(...total)} after ${x.rounds.length} rounds` : `${hold ? `${hold}, r` : 'R'}ound ${x.rounds.length}`}</p>${taunt(won ? 'won' : 'beat', { round: x.rounds.length, at: w })}
  ${scorecard(x.rounds)}<p><b>You against ${him()}:</b> ${plural(w, 'win')}, ${plural(l, 'loss', 'losses')}.</p>${lost.length ? `<h3>${won ? 'What got past you' : 'What cost you the fight'}</h3><ul class="log past">${lost.join('')}</ul>` : '<p>Nothing got past you.</p>'}${wonBack(x)}
  <div class="foot"><div class="two">${button('leave', 'Finish', 'plain')}${button('steal', won ? 'Next fight' : 'Rematch', 'main')}</div></div>`;
}
const stealActs = {
  rename() { S.renaming = true; draw(); }, named() { const [name] = take('rival'); S.renaming = false; Local.set('rival', name || null); draw(); },
  steal: openSteal, nextcall: nextCall, nextround: nextRound, endfight: endFight, guess(k) { S.run.guess = +k; keep(); draw(); },
  claim() { if (S.run.guess == null) return say(`Tap the words ${rival()} changed first.`); Voice.hush(); S.run.phase = 'point'; go({}); },
  call(stood) { // taking his word says you'd missed it, when your phone didn't hear you
    const r = S.run, { k, real } = claimOf(r); r.stood = !!stood; if (real && !stood && !r.said) r.missed[r.lines[r.at]] = [...new Set([...r.missed[r.lines[r.at]] || [], k])]; go({});
  },
};
