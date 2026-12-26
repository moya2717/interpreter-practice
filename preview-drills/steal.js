// Steal the point: a fight against someone from the ladder. In the odd rounds they interpret the line and change one thing, and you catch it.
// In the even rounds you interpret, and they correct you. Sometimes they're right, and sometimes they're bluffing. Both train you to check a rendition against the original.
for (const m of MATCHES) { m.tape = tape(m.file); if (m.boss) m.other = tape(m.boss.file); } // each recording holds the line and then the rival's version of it. A cut's last number is where the line itself ends
const ROUNDS = 5, CALLS = 3;
const lineOnly = ([from, , end]) => [from, end];
const isSteal = r => r.now?.mode === 'steal', defends = n => n % 2 === 1, defending = r => defends(r.round), stealRuns = all => runs(all).filter(r => r.t === 'steal');
const wins = calls => calls.filter(c => c.won).length, tookRound = calls => wins(calls) > calls.length / 2;

// Before the fights, a match was five lines to catch. Those still count for the errors you've caught.
const fightsIn = plays => plays.filter(p => p.rounds), matchesIn = plays => plays.filter(p => p.points), callsOf = (p, defend) => (p.rounds || []).filter((_, n) => defends(n) === defend).flatMap(({ n, calls }) => calls.map(c => ({ n, ...c })));
const caughtIn = plays => plays.flatMap(p => p.points ? p.points.map(c => ({ n: p.n, i: c.i, k: c.k, won: c.caught })) : callsOf(p, false)), pointsIn = plays => caughtIn(plays).filter(c => c.k != null), rightIn = plays => caughtIn(plays).filter(c => c.k == null); // the boss also gets some lines right

/* The fight ------------------ */

// What the boss does in the five rounds where you catch him: a big mistake, a slight one, or none at all. One whole round can be right.
const PLANS = [['errors', 'errors', 'errors'], ['errors', 'errors', 'slight'], ['slight', 'slight', 'clean'], ['slight', 'errors', 'clean'], ['clean', 'clean', 'clean']];
const planAt = r => r.fight[r.round].plan?.[r.at] || 'errors', errorAt = r => scriptOf(r.now.n)[planAt(r)]?.[r.lines[r.at]];

// A different case in every round and three lines from each: the ones you've met least, and sooner if they hide a word you missed.
function dealFight(foe) {
  const plays = stealRuns(docs()), met = [...caughtIn(plays), ...plays.flatMap(p => callsOf(p, true))], hides = hiding(), pull = n => hides(n).length ? PULL : 0, times = (n, i) => met.filter(c => c.n === n && (i == null || c.i === i)).length;
  const sorted = list => shuffle([...list]).sort((a, b) => times(a.id) - pull(a.id) * CALLS - times(b.id) + pull(b.id) * CALLS), own = sorted(MATCHES.filter(m => m.foe === foe.id)), half = foe === BOSS ? ROUNDS : Math.ceil(ROUNDS / 2), caught = own.slice(0, half), plans = foe === BOSS ? shuffle(PLANS.map(shuffle)) : [];
  const held = sorted(foe === BOSS ? MATCHES.filter(m => m.foe !== BOSS.id) : [...own.slice(half), MATCHES.find(m => m.id === foe.also)]).slice(0, foe === BOSS ? half : half - 1); // these are never read in the rival's voice, so any opponent's case will do
  return [...Array(caught.length + held.length)].map((_, n) => ({ n: (defends(n) ? held : caught)[n >> 1].id, plan: defends(n) ? undefined : plans[n >> 1] })).map(({ n, plan }) => ({ n, plan, lines: shuffle(scriptOf(n).lines.map((_, i) => i)).sort((a, b) => times(n, a) - times(n, b) - PULL * (hides(n, [a]).length - hides(n, [b]).length)).slice(0, CALLS).sort(), calls: [] }));
}
function openFight(id) {
  const foe = LADDER.find(f => f.id === id), fight = dealFight(foe), tool = { t: 'script', n: fight[0].n, mode: 'steal', pick: 'all' };
  openGame('Steal the point', tool, { ...openTool(tool), phase: 'meet', foe: id, fight, round: 0, lines: fight[0].lines });
  loadRound(S.run); answerBack(S.run, id, 'meet'); go({}); talkBack();
}
const tapesOf = ({ n, plan }) => { const m = scriptOf(n); return [m.tape, ...plan?.some(p => p !== 'errors') ? [m.other] : []]; }, roundReady = x => tapesOf(x).every(t => t.sound || t.state === 'failed');
const inRow = calls => calls.length - 1 - calls.findLastIndex(c => !c.won);
function called(r) { // what they say to the call on screen
  const calls = [...r.fight.flatMap(x => x.calls), callNow(r)], row = inRow(calls), mood = marked(r, row, calls.slice(-2).every(c => !c.won) && calls.length > 1 ? HOT : 0); answerBack(r, foeOf(r).id, row ? mood === 'hot' ? 'hot' : 'got' : 'lost');
}
const rethink = r => { if (isSteal(r) && r.stood != null && callNow(r).won !== r.streak > 0) called(r); }; // a mark you changed changed the call, so they say something else
const loadRound = r => r.fight.slice(r.round, r.round + 2).flatMap(tapesOf).forEach(t => t.load()); // the next one is ready before you get there
function fightSound(r) { // what to play: the line alone when you interpret, and otherwise the line and then the version that the plan asks for
  const m = scriptOf(r.now.n), i = r.lines[r.at], plan = planAt(r); return defending(r) ? [m.tape, lineOnly(m.cuts[i])] : plan === 'errors' ? [m.tape, m.cuts[i]] : [m.other, m.boss[plan][i]];
}
const versionsOf = (n, i, k) => answerParts(lineOf(n, i).answer).find(p => p.k === k).versions;

// What they say you got wrong. A real miss that your phone is sure of comes with the right word. Anything else is a bluff, and the word they offer is always wrong.
// Without voice answers they can't know what you said, so they pick a detail and it's your own marks that settle it.
function claimOf(r) {
  if (r.claim) return r.claim;
  const i = r.lines[r.at], error = errorAt(r), missed = (r.missed[i] || []).filter(k => r.marked?.[k] === 'lost'), legal = missed.filter(k => details(r.now.n, i)[k].term);
  const from = r.said ? legal.length ? legal : missed : details(r.now.n, i).map((_, k) => k), real = from.length && Math.random() < (r.said ? .7 : .5), k = real ? shuffle([...from])[0] : error.k;
  r.claim = { k, real: !!real, says: real ? versionsOf(r.now.n, i, k)[0] : error.says }; keep(); return r.claim;
}
const missedIt = r => (r.missed[r.lines[r.at]] || []).includes(claimOf(r).k);
function callNow(r) { // the call on screen, or none yet. When they correct you it follows your marks, so changing a mark can change who gets the point
  const i = r.lines[r.at]; if (!defending(r)) { const k = errorAt(r)?.k ?? null; return r.phase === 'point' ? { i, k, won: r.guess === (k ?? 'clean') } : null; }
  if (r.stood == null) return null; const { k, real, says } = claimOf(r); return { i, k, real, stood: r.stood, says, won: real && missedIt(r) ? !r.stood : r.stood };
}
const callsSoFar = r => [...r.fight[r.round].calls, callNow(r)].filter(Boolean);

function nextCall() {
  const r = S.run, round = r.fight[r.round]; round.calls.push(callNow(r)); round.missed = r.missed; Recorder.clear();
  if (r.at + 1 === r.lines.length) { r.phase = 'card'; r.stood = r.claim = null; r.fx = ''; loadRound({ ...r, round: Math.min(r.round + 1, r.fight.length - 1) }); if (ending(fought(r), r.fight.length)) { r.reply = null; return go({}); } answerBack(r, foeOf(r).id, tookRound(round.calls) ? 'got' : 'lost'); go({}); return talkBack(); } // once it's over, the last word waits for the next screen
  startLine({ at: r.at + 1 });
}
function nextRound() {
  const r = S.run, round = r.round + 1, { n, lines } = r.fight[round]; r.hidden = [...r.hidden || [], ...hiding()(n, lines)];
  startLine({ round, now: { ...r.now, n }, lines, at: 0, missed: {}, repeats: 0 });
}
function startLine(change) { go({ run: { ...S.run, ...UNANSWERED, phase: 'hear', guess: null, claim: null, stood: null, ...change } }); play(); }

const points = calls => [[8, 10], [9, 10], [10, 9], [10, 8]][wins(calls)];
const HOLDS = { l: 'Rear naked choke', m: 'Triangle choke', n: 'Armbar', h: 'Guillotine choke', t: 'Kimura', p: 'Americana' }; // which one goes by the kind of detail it came down to
// Sweeping rounds where you catch them is a knockout, and rounds where they correct you a submission: two of them, or three against the boss. Otherwise it's a decision, for the first past half the rounds.
// Ten rounds can end five all. Then the points decide, and a tie leaves the boss where he is.
const sweepsFor = of => of > ROUNDS ? 3 : 2;
function ending(rounds, of = ROUNDS) {
  const sweeps = sweepsFor(of), kindOf = ({ n, calls: [c] }) => details(n, c.i)[c.k].kind, swept = (won, defend) => rounds.filter((r, n) => defends(n) === defend && r.calls.every(c => c.won === won));
  for (const won of [true, false]) {
    if (swept(won, false).length >= sweeps) return { won, how: 'knockout' };
    if (swept(won, true).length >= sweeps) return { won, how: 'submission', hold: HOLDS[kindOf(swept(won, true).at(-1))] };
    if (rounds.filter(r => tookRound(r.calls) === won).length > of / 2) return { won, how: 'decision' };
  }
  if (rounds.length === of) { const [mine, theirs] = totals(rounds); return { won: mine > theirs, how: 'decision' }; }
}
const totals = rounds => rounds.map(r => points(r.calls)).reduce(([a, b], [c, d]) => [a + c, b + d], [0, 0]);
const fought = r => r.fight.filter(x => x.calls.length === CALLS);
function fightWords(rounds) { // a term you caught or kept stays with you, and one that got past you drops
  const all = rounds.flatMap(({ n, calls, missed }, at) => defends(at) ? (w => [...w.kept.map(key => [key, true]), ...w.dropped.map(key => [key, false])])(courtWords(n, missed || {})) : calls.map(c => [details(n, c.i)[c.k]?.term, c.won])).filter(([key]) => key), dropped = [...new Set(all.filter(([, won]) => !won).map(([key]) => key))];
  return { kept: [...new Set(all.map(([key]) => key))].filter(key => !dropped.includes(key)), dropped };
}
const wordsOfRun = r => fightWords(r.fight.slice(0, r.round + 1).map((x, n) => n === r.round && x.calls.length < CALLS ? { ...x, calls: callsSoFar(r), missed: r.stood == null ? x.missed : r.missed } : x));
function endFight() {
  const r = S.run, rounds = fought(r), words = fightWords(rounds);
  r.marks = lostCards(words); finishTool({ t: 'steal', foe: r.foe, n: rounds[0].n, rounds: rounds.map(({ n, calls }) => ({ n, calls })), end: ending(rounds, r.fight.length), ...words }); lastWord(foeOf(r).id, ending(rounds, r.fight.length).won ? 'won' : 'beat');
}

/* What they say ------------------ */

const CUTS = [w => `It’s ${w}. Do keep up.`, w => `The words are ${w}. You knew that once.`, w => `Correction: ${w}. You’re welcome.`, w => `I’d have said ${w}. And I’m listening.`, w => `Let the record show ${w}.`];
const oneOf = (list, r) => list[((r.round || 0) * 3 + (r.at || 0) + (r.fight?.[0].lines[0] || 0)) % list.length]; // the same line for as long as you're on this screen
const taunt = r => says(r, 79);

/* Screens ------------------ */

const capital = w => w[0].toUpperCase() + w.slice(1), he = foe => foe.they[0], him = foe => foe.they[1];
const roundName = (n, foe) => defends(n) ? 'Hold your ground' : `Catch ${him(foe)}`;
const board = (calls, foe) => `<div class="score" role="img" aria-label="You ${wins(calls)}, ${nameOf(foe)} ${calls.length - wins(calls)}"><span>You <b>${wins(calls)}</b></span><span><b>${calls.length - wins(calls)}</b> ${nameOf(foe)}</span></div>`;
const scorecard = (rounds, foe, of = rounds.length) => `<table class="card-table"><tr><th>Round</th><th>You</th><th>${nameOf(foe)}</th></tr>${each(of, n => { const [a, b] = rounds[n] ? points(rounds[n].calls) : ['', '']; return `<tr><td>${n + 1}. ${roundName(n, foe)}</td><td class="${a > b ? 'won' : ''}">${a}</td><td class="${b > a ? 'won' : ''}">${b}</td></tr>`; })}</table>`;
const fightTop = r => `<p class="count">Round ${r.round + 1} of ${r.fight.length}, call ${r.at + 1} of ${CALLS}. ${roundName(r.round, foeOf(r))}.</p>${onPage(r)}`;
const repeatsLeft = r => foeOf(r).repeats - r.repeats, canBeRight = r => !!r.fight.some(x => x.plan);
function rules(r) {
  const foe = foeOf(r), of = r.fight.length, long = of > ROUNDS, He = capital(he(foe));
  return `<p><b>${long ? 'Odd rounds' : 'Rounds 1, 3 and 5'}:</b> ${he(foe)} interprets${canBeRight(r) ? '. The mistake may be big, tiny or not there at all. Tap it, or say that he got it right.' : ' and changes one thing. Tap it.'}</p><p><b>${long ? 'Even rounds' : 'Rounds 2 and 4'}:</b> you interpret, and ${he(foe)} corrects you. ${He} may be right, or bluffing.</p>
  <details><summary>How a fight ends</summary><p>Three calls a round. Win two and it’s 10-9 to you. Win all three and it’s 10-8.</p><p><b>Knockout:</b> win every call in ${long ? 'three' : 'two'} of the rounds where you catch ${him(foe)}.</p><p><b>Submission:</b> win every call in ${long ? 'three of the' : 'both'} rounds where ${he(foe)} corrects you.</p><p><b>Decision:</b> the first to win ${Math.floor(of / 2) + 1} rounds.${long ? ' Five all goes to the points, and a tie goes to him.' : ''}</p><p>${He} can finish you the same ways. You get ${plural(foe.repeats, 'repeat')} a round.${long ? ' Close the app whenever you need to, and the fight waits for you.' : ''}</p></details>`;
}

const nameForm = () => Local.get('rival') && !S.renaming ? button('rename', `Rename ${nameOf(BOSS)}`, 'quiet') : `<div class="form"><label for="rival">Name the boss. It stays on this phone.</label><input id="rival" maxlength="24" autocomplete="off" placeholder="Evil You" value="${esc(S.form.rival ?? Local.get('rival') ?? '')}">${button('named', 'Save the name', 'plain')}</div>`;

function stealView(r) {
  const foe = foeOf(r), name = nameOf(foe), { who, answer } = lineOf(r.now.n, r.lines[r.at]), error = errorAt(r), match = scriptOf(r.now.n), [from, to] = who === 'Q' ? ['English', 'Spanish'] : ['Spanish', 'English'], lang = who === 'Q' ? 'es' : 'en', offline = tapesOf(r.fight[r.round]).some(t => t.state === 'failed');
  const ready = (label, act) => roundReady(r.fight[r.round]) ? button(act, label, 'main') : '<p role="status">Getting the voices…</p>', noVoices = offline ? `<p>The voices didn’t download, so your phone reads the line and you read ${name}’s version. It needs silent mode off.</p>` : '';
  if (r.phase === 'meet') { const [won, lost] = tallyOf(fightsWith(fightsIn(stealRuns(docs())), foe)); return `<p class="count">${foe.court}${won + lost ? `. You ${won}, ${him(foe)} ${lost}` : ''}</p><h1>${name}</h1>${duelScene(r)}${taunt(r)}<p>${foe.habit}</p>${rules(r)}<div class="foot">${noVoices}${ready('Fight', 'begin')}</div>`; }
  if (r.phase === 'card') return cardView(r);
  const top = fightTop(r), left = repeatsLeft(r);
  if (r.phase === 'hear') return `${top}<div class="card hear">${duelScene(r)}${button('play', !r.heard ? defending(r) ? 'Play the line' : 'Play both' : left > 0 ? `Repeat, ${left} left` : 'No repeats left', `play ${who === 'Q' ? 'en' : 'es'}`)}
      <p class="big">${defending(r) ? `Interpret it into ${to}. ${name} is listening.` : `First the line in ${from}, then ${name}’s version. ${canBeRight(r) ? 'Did anything change?' : 'What changed?'}`}</p>${defending(r) ? answerTools(r) : ''}</div>
      <div class="foot">${noVoices && r.at === 0 ? noVoices : ''}${!defending(r) ? button('phase', 'I heard it', r.heard ? 'main' : 'plain', 'choose') : hearing(r) ? '' : button('reveal', 'I’ve interpreted it', r.heard && !byVoice() ? 'main' : 'plain')}</div>`;
  if (r.phase === 'choose') return `${top}<p>${name} said this. Tap the words that changed the meaning${canBeRight(r) ? ', if any did' : ''}.</p>
    <p class="big line" lang="${lang}">${answerParts(answer).map(p => p.versions ? `<span class="key guess" role="button" tabindex="0" aria-pressed="${r.guess === p.k}" data-do="guess" data-arg="${p.k}">${esc(p.k === error?.k ? error.says : p.text)}</span>` : esc(p.text)).join('')}</p>
    <div class="foot">${canBeRight(r) ? `<div class="two">${button('claim', 'He got it right', 'plain', 'clean')}${button('claim', 'That’s the one', r.guess == null ? 'plain' : 'main')}</div>` : button('claim', 'That’s the one', r.guess == null ? 'plain' : 'main')}</div>`;
  if (r.phase === 'point') return pointView(r, match, error, answerParts(answer), lang);
  return challengeView(r, lang);
}
function pointView(r, match, error, parts, lang) {
  const i = r.lines[r.at], foe = foeOf(r), { won } = callNow(r), top = `${fightTop(r)}${duelScene(r)}${taunt(r)}`, foot = `<div class="foot">${nextButton(r)}</div>`;
  if (!error) return `${top}<h1>${won ? 'You left it alone.' : 'He had it right.'}</h1><p>${won ? 'Every detail was there, and you didn’t accuse a good version.' : 'Every detail was there. Accusing a good version costs you the point, as it would cost you the court’s trust.'}</p>${bothSides(match.id, i, [])}${foot}`;
  const own = details(match.id, i)[error.k], [right, ...others] = parts.find(p => p.k === error.k).versions, p = { k: error.k, text: right, versions: [right, ...others] }, row = detailRow({ p, x: exact(error.says, [p], lang)[p.k], from: own.text, whose: nameOf(foe), why: esc(error.why), key: own.term, lang });
  return `${top}<h1>${won ? 'Point stolen.' : `${nameOf(foe)} keeps it.`}</h1>${planAt(r) === 'slight' ? '<p class="note">A slight one, and the examiner would still count it.</p>' : ''}${bothSides(match.id, i, [error.k])}<ul class="compare">${won ? row.replace('class="gone"', 'class="kept"').replace(sign('lost'), sign('heard')) : row}</ul>${foot}`;
}
// They name one detail and what they say it should have been. Nothing here says whether they're right.
function challengeView(r, lang) {
  const i = r.lines[r.at], foe = foeOf(r), { k, says } = claimOf(r), parts = target(r, r.now).parts, mine = r.said && exact(r.said, parts, lang)[k].mine, word = `<b lang="${lang}">${esc(says)}</b>`;
  return `${fightTop(r)}${duelScene(r)}<h1>${nameOf(foe)} objects.</h1><p>For “${esc(details(r.now.n, i)[k].text)}”${mine ? `, you said <b lang="${lang}">${esc(mine)}</b>` : ''}.</p><p class="big">“${oneOf(CUTS, r)(word)}”</p>
    <p>Is ${he(foe)} right, or bluffing?</p><div class="foot"><div class="two">${button('call', `Take ${foe.they[2]} word`, 'main', '')}${button('call', 'Stand by mine', 'main', 1)}</div></div>`;
}
// Above your marks once you've made the call: who was right, and why.
function rulingOn(r) {
  const foe = foeOf(r), He = capital(he(foe)), { won, real, stood, says } = callNow(r), lang = target(r, r.now).lang, word = `<b lang="${lang}">${esc(says)}</b>`, missed = missedIt(r);
  const head = !real ? stood ? `${He} was bluffing.` : `${He} was bluffing, and you gave in.` : missed ? stood ? `${He} had you there.` : `${He} was right, and you took it.` : stood ? 'You had it all along.' : 'You had it right, and gave in.';
  const why = !real ? esc(errorAt(r).why) + (stood && missed ? ` ${capital(foe.they[2])} word was wrong, but yours needs work too.` : '') : missed ? `${word} is right, and that detail got lost.` : `${word} is right, and so was yours.`;
  return `${duelScene(r)}${taunt(r)}<h1>${head}</h1><p>${why}</p>${real && !r.said ? '<p class="note">I can’t hear you with voice answers off, so your own marks decide this one. Tap the detail below if you missed it.</p>' : ''}<h3>What you interpreted</h3>`;
}
const nextButton = r => button('nextcall', r.at + 1 === r.lines.length ? 'See the scorecard' : 'Next call', 'main');
function cardView(r) {
  const foe = foeOf(r), name = nameOf(foe), of = r.fight.length, rounds = fought(r), calls = rounds.at(-1).calls, end = ending(rounds, of), won = tookRound(calls), [a, b] = points(calls), next = r.round + 1;
  const again = defends(r.round), sweeps = rounds.filter((x, n) => defends(n) === again && x.calls.every(c => c.won === won)).length;
  const close = !end && calls.every(c => c.won === won) && next + 1 < of && sweeps + 1 === sweepsFor(of) ? `<p class="note">${won ? again ? `Win all three when ${he(foe)} corrects you again, and ${he(foe)} taps.` : 'One more clean round like that and it’s a knockout.' : again ? `Careful. Lose all three when ${he(foe)} corrects you again, and you tap.` : `Careful. If ${name} takes every call in another of those, you’re knocked out.`}</p>` : '';
  return `<p class="count">Round ${r.round + 1} of ${of}</p>${duelScene(r)}${end ? '' : taunt(r)}<h1>${won ? 'Your round' : `${name}’s round`}, ${won ? `${a}-${b}` : `${b}-${a}`}.</h1>${scorecard(rounds, foe, end ? rounds.length : of)}${close}
    <div class="foot">${!end && !roundReady(r.fight[next]) ? '<p role="status">Getting the voices…</p>' : end ? button('endfight', 'See how it ended', 'main') : `<p>Next: ${defends(next) ? `you interpret, and ${name} corrects you.` : `${he(foe)} interprets, and you catch ${him(foe)}.`}</p>${button('nextround', `Round ${next + 1}`, 'main')}`}</div>`;
}

function gotPast({ n, i, k, stood, real }, defend, foe) { // one call you lost, and the words to take with you
  if (k == null) return `<li><b>${esc(plain(lineOf(n, i).text))}</b><i>He had it right</i></li>`;
  const { who } = lineOf(n, i), lang = who === 'Q' ? 'es' : 'en', He = capital(he(foe)); return `<li><b>${esc(details(n, i)[k].text)}</b><span lang="${lang}">${esc(versionsOf(n, i, k)[0])}</span>${defend ? `<i>${real ? stood ? `${He} was right` : 'You had it' : `${He} was bluffing`}</i>` : ''}</li>`;
}
function stealEnd(x) {
  if (!x.rounds) return `<h1>You caught ${x.points.filter(p => p.caught).length} of ${x.points.length}.</h1><div class="foot">${button('leave', 'Finish', 'main')}</div>`;
  const foe = foeOf(x), name = nameOf(foe), fights = fightsIn(stealRuns(docs())), mine = fightsWith(fights, foe), next = nextFoe(fights), climbed = x.end.won && next !== foe && mine.filter(p => p.end.won && p.foe).length === 1;
  const { won, how, hold } = x.end, [w, l] = tallyOf(mine), lost = x.rounds.flatMap(({ n, calls }, at) => calls.filter(c => !c.won).map(c => gotPast({ n, ...c }, defends(at), foe))), rounds = x.rounds.map(r => tookRound(r.calls)), total = totals(x.rounds);
  return `${duel({ foe, rounds, of: foe === BOSS && x.foe ? ROUNDS * 2 : ROUNDS, state: won ? 'won' : 'beat', moving: true })}${taunt(S.run)}<h1>${won ? 'You win' : `${name} wins`} by ${how}.</h1><p class="big">${how === 'decision' ? `${Math.max(...total)}-${Math.min(...total)} after ${x.rounds.length} rounds` : `${hold ? `${hold}, r` : 'R'}ound ${x.rounds.length}`}</p>
  ${climbed ? `<p class="note"><b>${nameOf(next)}</b> is next. ${next.habit}</p>` : won && foe === BOSS ? '<p class="note">The whole ladder is yours.</p>' : ''}${scorecard(x.rounds, foe)}<p><b>You against ${name}:</b> ${plural(w, 'win')}, ${plural(l, 'loss', 'losses')}.</p>${lost.length ? `<h3>${won ? 'What got past you' : 'What cost you the fight'}</h3><ul class="log past">${lost.join('')}</ul>` : '<p>Nothing got past you.</p>'}${wonBack(x)}
  <div class="foot"><div class="two">${button('leave', 'Finish', 'plain')}${climbed ? button('fight', `Fight ${nameOf(next)}`, 'main', next.id) : button('fight', 'Rematch', 'main', foe.id)}</div></div>`;
}
const stealActs = {
  rename() { S.renaming = true; draw(); }, named() { const [name] = take('rival'); S.renaming = false; Local.set('rival', name || null); draw(); },
  steal() { REPLIES.steal.tape.load(); go({ run: null, tab: 'games', pick: 'steal' }); }, fight: openFight, nextcall: nextCall, nextround: nextRound, endfight: endFight, guess(k) { S.run.guess = +k; keep(); draw(); },
  claim(clean) { if (clean) S.run.guess = clean; if (S.run.guess == null) return say(`Tap the words ${foeOf(S.run).name || Local.get('rival') || 'Evil You'} changed first.`); Voice.hush(); S.run.phase = 'point'; called(S.run); go({}); talkBack(); },
  call(stood) { // taking their word says you'd missed it, when your phone didn't hear you
    const r = S.run, { k, real } = claimOf(r); r.stood = !!stood; if (real && !stood && !r.said) r.missed[r.lines[r.at]] = [...new Set([...r.missed[r.lines[r.at]] || [], k])]; called(r); go({}); talkBack();
  },
};
