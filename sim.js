// Simultaneous: you choose a case and a speed, interpret over the speech, then see your décalage and what you lost.
// Décalage is timed on real phrases: from the moment the speaker finishes one to your tap when you've said it, live or while hearing your own recording.
// In easy mode you read the speaker, and your words show below. In hard mode you hear the speaker, and your words can't show: an iPhone wrote them down until the voice began,
// and then next to nothing, three rounds out of three (December 26).
const PACES = [80, 100, 120, 140, 160], RANGE = [2, 6]; // words a minute; seconds behind the speaker
const speeches = () => [...COURT.parts, ...Cases.speeches], caseNames = () => [...new Set(speeches().map(p => p.case))], Court = tape(COURT.file);
const partsOf = name => speeches().filter(p => p.case === name), byPhone = name => partsOf(name).some(p => p.kind === 'book'); // a case from your books has no recording, so the phone reads it
function simSet() { const set = { case: '', part: 0, pace: 100, how: 'recording', words: false, easy: false, ...S.sim }; if (!partsOf(set.case).length) set.case = caseNames()[0]; if (set.how === 'follow') set.how = 'recording'; if (set.how === 'recording' && (byPhone(set.case) || !Recorder.works)) set.how = 'taps'; return set; }
const secs = ([from, to]) => (to - from) / BYTES;
const isSim = r => r.now?.t === 'sim';

// How far you got, by the clock: what the speaker finished at least three seconds ago counts, because you're still behind.
const reached = r => Sim.score ? Sim.score.lines.filter(l => l.at + secs(l.cut) + 3 * Sim.score.rate <= (r.t || 0)).length : 0;

// The whole round on one clock: when each line starts, and each phrase to time, in seconds of the recording.
function score(r) {
  const parts = r.ids.map(scriptOf), lines = parts.flatMap(p => p.lines.map((_, i) => ({ id: p.id, i, cut: p.cuts[i], cue: p.cues[i], text: plain(p.lines[i][1]) }))); let at = 0;
  for (const l of lines) { l.at = at; at += secs(l.cut); }
  const cues = lines.flatMap((l, n) => l.cue ? [{ n, k: l.cue[0], at: l.at + l.cue[1], en: details(l.id, l.i)[l.cue[0]].text, es: answerParts(lineOf(l.id, l.i).answer).find(p => p.k === l.cue[0]).text }] : []);
  const upto = r.upto ?? lines.length; // you can stop before the end, and then only what you got to counts
  return { lines: lines.slice(0, upto), cues: cues.filter(c => c.n < upto), length: at, rate: r.pace / (lines.reduce((n, l) => n + l.text.split(' ').length, 0) / at * 60) };
}

const Sim = { score: null, over: 0, offset: null, begun: 0, now() { return this.over ? this.score.length + (Date.now() - this.over) / 1000 * this.score.rate : S.run.how === 'easy' ? this.begun && Math.max(0, Date.now() - this.begun) / 1000 * this.score.rate : this.byPhone ? Reader.now() : Voice.player.currentTime; } };

async function startSim() {
  const r = S.run, set = simSet(), parts = partsOf(set.case), how = set.easy ? 'easy' : set.how; Sim.byPhone = byPhone(set.case); if (!set.easy && !Sim.byPhone && !Court.sound) return Court.load();
  Awake.hold(); Voice.hush(); Listen.cancel(); if (r.phase === 'talk' || how !== 'recording') Recorder.drop();
  if (['talk', 'ready'].includes(r.phase)) keepPart(r); // starting over keeps what you did first
  const mini = how === 'recording' && !!Mini.set;
  if (how === 'recording' && !Recorder.live) { // first the microphone, while any sound is yours, and the speech at your next tap
    try { await Recorder.startBest(set.mic); } catch { S.sim = { ...set, how: 'taps' }; say('Your phone didn’t let this app use the microphone, so I went back to taps.'); }
    r.phase = 'setup'; return go({});
  }
  if (mini) { const round = Mini.begin(); r.mini = round.name; Recorder.how = { audioBitsPerSecond: 64000 }; Recorder.piece = data => Mini.piece(round, data); Recorder.turn(); } else delete r.mini; // a fresh recording from here on, so the try before the speech isn't in it
  Object.assign(r, { ids: (parts[set.part] ? [parts[set.part]] : parts).map(p => p.id), pace: set.pace, how, words: set.easy || set.words, lag: {}, missed: {}, felt: '', cue: 0, upto: null, checks: null, heard: null, speech: '', when: [], t: 0, fresh: Date.now() }); delete r.wrong; delete r.log;
  r.hidden = r.ids.flatMap(id => hiding()(id));
  Object.assign(Sim, { score: score(r), over: 0, offset: null, begun: 0 });
  r.phase = 'talk'; go({}); if (how === 'easy') return hearEasy();
  const heard = {
    ended() { if (S.run === r && r.phase === 'talk') Sim.over = Date.now(); }, // you're still a few seconds behind, so finish your sentence
    otherwise() { if (S.run !== r) return; Recorder.stop(); if (r.how === 'recording') S.sim = { ...set, how: 'taps' }; r.phase = 'setup'; go({}); say(r.how === 'recording' ? 'Your phone stopped the speech while its microphone was on. Start again with taps.' : 'The sound didn’t start. Tap to try again.'); },
  };
  Sim.byPhone ? Reader.play(Sim.score, r.pace, heard) : Court.play(Sim.score.lines.map(l => l.cut), Sim.score.rate, heard);
}
async function simDone() {
  const r = S.run; Sim.over = 0; r.phase = 'wait'; draw(); if (Listen.live) { Listen.stop(); await Sim.written; if (S.run !== r) return; } Voice.hush(); Awake.let(); await Recorder.stop(); draw();
  r.phase = r.how === 'off' ? 'felt' : 'mark'; if (r.how === 'easy') compare(r);
  if (Mini.find(r.mini)) { handOver(r); return S.run === r && go({}); }
  if (r.how === 'recording') try { // read it at once, so any second of it can be played back exactly
    await Recorder.read(); r.phase = 'listen'; r.at = 0;
  } catch { say('I couldn’t read the recording, so there’s no décalage this time.'); }
  if (S.run === r) go({});
}

// You end it early, and only what you got to counts.
function simStop() {
  const r = S.run; r.t = Sim.now(); const upto = reached(r); if (!upto) return say('Wait for the first sentence to end, and then you can stop.');
  r.upto = upto; Sim.score = score(r); return simDone();
}
function simLeaves(r) { // closing it in the middle first shows the part you did, so your marks aren't lost
  if (!isSim(r) || r.phase !== 'talk') return false; r.t = Sim.now(); if (!reached(r)) return false;
  simStop(); say('This is the part you did, so you can mark it. Close once more to leave.'); return true;
}
function simSoFar(r) { // what a round left in the middle leaves behind, one entry for each speech
  if (!r.ids || !['talk', 'ready', 'felt', 'mark'].includes(r.phase)) return [];
  const round = Mini.find(r.mini); if (round) { if (round.whole) return []; r.t = (r.t || 0) - PIECE / 1000 * Sim.score.rate; r.upto = reached(r); if (r.upto) handOver(r); else Mini.forget(round); return []; } // the last piece may not be in yet. Your mini PC writes the rest, so there's nothing to mark now
  if (['talk', 'ready'].includes(r.phase)) { Sim.score = score({ ...r, upto: null }); r.upto = reached(r); Sim.score = score(r); if (r.how === 'easy') compare(r); }
  const s = Sim.score ||= score(r); return r.ids.flatMap(id => { const rows = s.lines.map((l, row) => ({ id: l.id, i: l.i, row })).filter(x => x.id === id), own = linesHeard(r, rows), lag = lagIn(r, id); return Object.keys(own.lines).length || lag.some(([, x]) => x != null) ? [{ t: 'script', n: id, mode: 'sim', pick: 'sim', ...own, pace: r.pace, how: r.how, lag }] : []; });
}
const lagIn = (r, id) => r.how === 'off' ? [] : Sim.score.cues.map((c, i) => [c, i]).filter(([c]) => Sim.score.lines[c.n].id === id).map(([c, i]) => [Sim.score.lines[c.n].i, r.lag[i] ?? null]);

/* Easy mode: the speaker is text, and your words show as you speak ---------- */

// The text starts to run a moment after the microphone is on. A microphone that stopped can be started again, and the words so far stay.
function hearEasy() {
  const r = S.run, before = r.speech, wrote = text => { r.speech = `${before} ${text}`.trim(); r.fresh = Date.now(); const n = r.speech.split(' ').length, t = Sim.now(); while (r.when.length < n) r.when.push(t); r.when.length = n; r.t = t; showLive(r.speech); keep(); };
  r.fresh = Date.now(); Sim.written = new Promise(ok => Listen.start('es', { limit: 20 * 60000, hear: wrote,
    changed() { if (Listen.ready && !Sim.begun) Sim.begun = Date.now() + 1500; if (Listen.ready) r.fresh = Math.max(r.fresh, Date.now()); },
    done([text]) { wrote(text); ok(); },
    fail(why) { ok(); if (S.run !== r || r.phase !== 'talk' || Sim.begun) return; r.phase = 'setup'; go({}); say(/not-allowed/.test(why) ? 'Your phone didn’t let this app listen.' : 'The microphone didn’t come on. Try again.'); } }));
}
function earOfSim(r) { // what the sign says while the text runs
  if (!Listen.live) return ['lost', 'The microphone stopped. I kept your words so far.'];
  if (!Listen.ready) return ['off', 'Turning the microphone on…'];
  return Date.now() - r.fresh > 8000 ? ['quiet', 'No new words are coming in.'] : ['on', r.when.length ? `Listening. ${plural(r.when.length, 'word')} so far.` : 'Go ahead, I’m listening.'];
}
const SLOW = 20; // seconds behind the speaker, after which it can't be the same phrase any more
function compare(r) { // at the end: your words against the speech, and how long after the speaker your phone wrote each timed phrase
  const { lines: done, cues, rate } = Sim.score, { lines } = score({ ...r, upto: null }); if (!r.speech) return; // the whole speech, so what you said for a later line never stands for an earlier one
  const list = lines.flatMap((l, row) => l.i ? [] : phrases(l.id, lines.filter(x => x.id === l.id).map(x => x.i), 'es').map(p => ({ ...p, row: row + p.i }))), place = wordPlaces(r.speech.split(' '), 'es'), { heard } = follow(tokens(r.speech, 'es'), list, 'es');
  cues.forEach((c, n) => { const at = r.when[place.findIndex(p => p >= heard[list.findIndex(p => p.row === c.n && p.k === c.k)])], back = (at - c.at) / rate; if (back >= 0 && back < SLOW) r.lag[n] = half(back); });
  const all = sorted(r.speech, lines.map((l, row) => ({ n: l.id, i: l.i, row })), list, 'es'); all.forEach(h => sayLine(r, h.n, h.i, h.kept)); r.heard = all.slice(0, done.length); r.checks = unheard(r.heard);
}

/* Hard mode: your mini PC writes down your words --------------------------- */

// The round goes to your mini PC with all it needs to be checked later, so you can go on to the next one.
function handOver(r) {
  const round = Mini.find(r.mini), run = JSON.parse(JSON.stringify({ ...r, phase: 'mark' })); delete run.mini; r.sec = 0; r.phase = 'sent'; keep();
  return Mini.end(round, { run, offset: Sim.offset || 0, at: Date.now() });
}
function openWords({ name, about: { run, offset }, words }) { // the seconds in the recording become seconds of the speech, as when you tap
  const round = Mini.find(name), r = { ...run, by: 'mini', speech: words.map(w => w[0]).join(' '), when: [] }; Sim.score = score(r); r.when = words.flatMap(([text, end]) => text.split(' ').map(() => (end - offset) * Sim.score.rate));
  compare(r); Mini.forget(round); go({ run: r });
}
Mini.written = round => {
  const r = S.run; if (r && isSim(r) && r.phase === 'sent' && r.mini === round.name) return openWords(round);
  if (r && isSim(r) && ['setup', 'ready'].includes(r.phase) && !typing()) draw(); if (r?.phase !== 'talk') say(`Your words from ${caseOf(round)} are in. You’ll find them in Simultaneous.`);
};
Mini.changed = () => { if (S.run && isSim(S.run) && S.run.phase === 'sent') draw(); };
const caseOf = ({ about: { run } }) => scriptOf(run.ids[0])?.case || 'your round';
const FAR = { off: 'I can’t reach your mini PC right now. Your round is safe on this phone and goes there by itself once it answers. Check that the listener is running there, and that Tailscale is on and Mullvad off on this phone.', code: 'Your mini PC didn’t accept the code, so your round waits on this phone. Connect it again with the code it shows.' };
function sentView(r) {
  const round = Mini.find(r.mini); if (!round) return `<h1>This round isn’t waiting any more.</h1><p>You can mark it yourself.</p><div class="foot">${button('simself', 'Mark it myself', 'main')}</div>`;
  const all = Math.round(Sim.score ? round.about.offset + Sim.score.length / Sim.score.rate : 0), got = round.upto ? `${clock(Math.min(round.upto, all || round.upto))}${all ? ` of ${clock(all)}` : ''} written so far.` : '';
  return `<h1>${round.trouble ? 'That one didn’t work.' : 'Your mini PC is writing down your words.'}</h1><p>${round.trouble ? 'Your mini PC couldn’t write this round out. You can try again, or mark it yourself.' : Mini.away ? FAR[Mini.away] : `They’re checked here as soon as they’re in. ${got} You don’t have to wait: start your next round, and this one will be ready in Simultaneous.`}</p>${waitingRounds(r.mini)}
    <div class="foot">${round.trouble ? button('simretry', 'Try again', 'main', round.name) : button('simnext', 'Next round', 'main')}${button('simself', 'Mark it myself', 'quiet')}</div>`;
}
// The rounds you went on from: ready to see, still being written, or gone wrong.
const waitingRounds = except => { const all = Mini.rounds.filter(r => r.whole && r.name !== except); return all.length ? `<h3>Your other rounds</h3><ul class="log">${all.map(r => `<li><b>${clockAt(r.about.at)}</b><span>${esc(caseOf(r))}</span><i>${r.words ? button('simsee', 'See your words', 'small', r.name) : r.trouble ? button('simretry', 'Try again', 'small', r.name) : 'Being written'}</i></li>`).join('')}</ul>` : ''; };
const clockAt = at => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const NOT_IN = { name: 'Type the computer’s name the way the listener shows it, with its dots.', code: 'That computer answered, but the code isn’t right.' };
const miniForm = () => Mini.set ? `<p>${button('minileave', 'Disconnect my mini PC', 'quiet')}</p>` : `<details class="form" ${S.form['mini-name'] ? 'open' : ''}><summary>Let my mini PC write down my words</summary><p>Then hard rounds get the same feedback as easy ones. Type what the listener’s window shows. It stays on this phone.</p>${field('mini-name', 'Computer', 'autocapitalize="off" autocorrect="off" spellcheck="false"')}${field('mini-code', 'Code', 'autocapitalize="off" autocorrect="off" spellcheck="false"')}${button('miniconnect', 'Connect', 'plain')}</details>`;

function simBeat() { // while the speech runs, only these pieces of the screen change
  const r = S.run; if (!r || !isSim(r) || r.phase !== 'talk' || !Sim.score) return;
  const { cues, lines, length, rate } = Sim.score, t = r.t = Sim.now(), left = Math.max(0, (length - t) / rate);
  if (Sim.offset === null && t > .15 && Recorder.live) Sim.offset = (performance.now() - Recorder.began) / 1000 - t / rate;
  if (r.how === 'easy') {
    if (!Sim.over && t >= length) Sim.over = Date.now();
    const [state, text] = earOfSim(r), sign = $('[data-ear]'); if (sign.textContent !== text) { sign.textContent = text; sign.parentNode.dataset.state = state; $('[data-do=simlisten]').hidden = !['quiet', 'lost'].includes(state); }
  }
  if (Sim.over && Date.now() - Sim.over > 6000) return simDone();
  $('[data-bar]').style.width = Math.min(100, t / length * 100) + '%'; $('[data-left]').textContent = Sim.over ? 'The speaker is done. Finish your sentence.' : `${clock(left)} left`;
  if (r.how === 'taps') { const n = cues.findLastIndex(c => c.at <= t), show = n >= 0 && !(n in r.lag) && (t - cues[n].at) / rate < 12 ? n : -1, el = $('[data-cue]'); if (el.dataset.arg !== String(show)) { el.dataset.arg = show; el.classList.toggle('on', show >= 0); el.innerHTML = show >= 0 ? `Tap once you’ve said<b>“${esc(cues[show].en)}”</b>` : 'Next phrase coming'; } }
  if (r.words) { // the words the speaker said 2 to 6 seconds ago are where your voice should be
    const n = lines.findLastIndex(l => l.at <= t), near = lines.slice(Math.max(0, n - 1), n + 1).flatMap(l => { const ws = l.text.split(' '), step = (secs(l.cut) - .3) / ws.length; return ws.map((w, i) => [w, l.at + (i + 1) * step]); });
    $('[data-words]').innerHTML = near.filter(([, at]) => at <= t && (t - at) / rate < 11).map(([w, at]) => { const back = (t - at) / rate; return back >= RANGE[0] && back <= RANGE[1] ? `<b>${esc(w)}</b>` : esc(w); }).join(' ');
  }
}

const half = s => Math.round(s * 2) / 2;
function said(n) { const c = Sim.score.cues[n]; if (!c) return; S.run.lag[n] = half(Math.max(0, (Sim.now() - c.at) / Sim.score.rate)); keep(); }

const inRecording = at => Math.max(0, Sim.offset || 0) + at / Sim.score.rate;
const LEAD = .5; // each stretch starts half a second before the speaker finishes the phrase
function hearCue() { const at = inRecording(Sim.score.cues[S.run.at].at); Recorder.hear(at - LEAD, at + 10); }
function there(yes) {
  const r = S.run; r.lag[r.at] = yes ? half(Math.max(0, Voice.player.currentTime - LEAD)) : null; Voice.hush();
  if (r.at + 1 < Sim.score.cues.length) { r.at++; go({}); hearCue(); } else { r.phase = 'mark'; go({}); }
}

function simFinish() {
  const r = S.run, s = Sim.score ||= score(r), out = [], marks = {};
  closeOpen(r);
  for (const id of r.ids) {
    const mine = s.lines.map((l, n) => [l, n]).filter(([l]) => l.id === id); if (!mine.length) continue; const lines = Object.fromEntries(mine.map(([l, n]) => [l.i, r.missed[n] || []])), wrong = Object.fromEntries(mine.filter(([, n]) => r.wrong?.[n]).map(([l, n]) => [l.i, r.wrong[n]])), words = courtWords(id, lines);
    Object.assign(marks, lostCards(words));
    out.push({ t: 'script', n: id, mode: 'sim', pick: 'sim', added: 0, repeats: 0, lines, pace: r.pace, how: r.how, felt: r.felt, ...(r.upto != null ? { upto: r.upto } : {}), ...(r.checks ? { heard: true } : {}), ...Object.keys(wrong).length && { wrong }, lag: lagIn(r, id), ...words });
  }
  r.marks = marks; r.results.push(...out); finishTool(); if (r.upto == null) lastWord('Mr. Okafor', mostly(simSum(out)));
}

/* Reading a round ---------------------------------------------------------- */

const lagState = s => s == null ? 'none' : s < RANGE[0] ? 'close' : s > RANGE[1] ? 'behind' : 'in';
const LAG = { in: 'In range', close: 'Too close', behind: 'Falling behind', none: 'No tap' };
const heardSim = x => x.mode === 'sim' && x.how !== 'easy' && scriptOf(x.n); // reading the speaker is easier than hearing one, so easy rounds stay out of your records
const simRounds = all => byTime(all).filter(d => d.results?.some(heardSim)).map(d => ({ day: d.day, ...simSum(d.results.filter(heardSim)) }));
// Lost details are counted on the line of each timed phrase and the line after it, because a slip often lands a few seconds late.
function simSum(xs) {
  const lag = xs.flatMap(x => x.lag.map(([i, s]) => ({ i, s, en: details(x.n, i)[scriptOf(x.n).cues[i][0]].text, state: lagState(s), near: [i, i + 1].filter(j => x.lines[j]).map(j => [x.lines[j].length, details(x.n, j).length]) }))), sums = xs.map(scoreRun);
  const near = state => lag.filter(l => l.state === state).flatMap(l => l.near).reduce((a, [lost, of]) => [a[0] + lost, a[1] + of], [0, 0]), count = state => lag.filter(l => l.state === state).length;
  return { lag, near, count, timed: lag.length - count('none'), of: sums.reduce((n, s) => n + s.of, 0), lost: sums.reduce((n, s) => n + s.lost, 0), pace: xs[0].pace, how: xs[0].how, early: xs.some(x => x.upto != null), checked: xs.every(x => x.heard), felt: xs[0].felt, case: scriptOf(xs[0].n).case, dropped: [...new Set(xs.flatMap(x => x.dropped))] };
}
function simNext(s) {
  const share = s.lost / s.of, at = PACES.indexOf(s.pace), often = state => s.timed >= 4 && s.count(state) / s.timed >= 1 / 3;
  if (s.early) return [s.pace, 'You stopped early, so play it to the end once before you change the speed.'];
  if (s.how === 'easy' && share <= .1) return [s.pace, 'Now try the same case in hard mode, where you hear the speaker.'];
  if (share > .25 && at > 0) return [PACES[at - 1], 'You lost more than a quarter, so take the same case a little slower.'];
  if (often('behind')) return [s.pace, 'Stay at this speed, and let go of a word sooner when you’re stuck. Falling behind costs you the next sentence.'];
  if (often('close')) return [s.pace, 'Stay at this speed, and wait for the verb before you start. Too close, and English word order leaks into your Spanish.'];
  if (share <= .1 && at < PACES.length - 1) return [PACES[at + 1], `${s.checked ? 'You' : 'By your marks you'} kept nine out of ten or more, so go up to ${PACES[at + 1]}.`];
  return [s.pace, 'Do the same case once more. The second time, the terms are ready before you need them.'];
}

function lagChart(lag) {
  const W = 340, H = 168, top = 10, x = i => 30 + (lag.length < 2 ? .5 : i / (lag.length - 1)) * (W - 46), y = s => H - 24 - Math.min(s, 10) / 10 * (H - 24 - top);
  const path = lag.map((l, i) => l.s == null ? '' : `${i && lag[i - 1].s != null ? 'L' : 'M'}${x(i).toFixed(1)} ${y(l.s).toFixed(1)}`).join('');
  return `<svg class="lag" viewBox="0 0 ${W} ${H}" role="img" aria-label="Seconds behind the speaker, from the start of the round to the end"><rect class="band" x="24" y="${y(RANGE[1])}" width="${W - 30}" height="${y(RANGE[0]) - y(RANGE[1])}" rx="8"/>
    ${[0, 2, 6, 10].map(s => `<text x="17" y="${y(s) + 4}" text-anchor="end">${s}</text>`).join('')}<path class="zero" d="M24 ${y(0)}H${W - 6}"/><text x="${W - 12}" y="${y(RANGE[1]) + 15}" text-anchor="end">Your range</text><path class="run" d="${path}"/>
    ${lag.map((l, i) => l.s == null ? `<path class="gap" d="M${x(i) - 4} ${y(0) - 4}l8 8m0-8l-8 8"/>` : `<circle class="${l.state}" cx="${x(i)}" cy="${y(l.s)}" r="6"><title>${esc(l.en)}: ${l.s} seconds, ${lower(LAG[l.state])}</title></circle>`).join('')}
    <text x="30" y="${H - 4}">Start</text><text x="${W - 12}" y="${H - 4}" text-anchor="end">End</text></svg>`;
}

/* Screens ------------------------------------------------------------------ */

const HOW = {
  taps: ['Taps, no microphone', 'When the speaker says a phrase, it lights up. Tap it once you’ve said it in Spanish. The microphone stays off, so nothing is recorded.'],
  recording: ['My recording', 'Records you, after a quick check where you hear yourself back. Put headphones on first if you have them, because they keep the speaker’s voice out of it. Afterwards you tap where you hear yourself say each phrase. The recording stays on this phone and is gone when you close the round. The app doesn’t write down or check your words, so you mark it yourself.'],
  off: ['Off', 'Just interpret. At the end you say how it felt, and that isn’t a measurement. The microphone stays off.'],
};
const BY_MINI = 'Records you, after a quick check where you hear yourself back. Put headphones on first if you have them, because they keep the speaker’s voice out of it. The recording goes to your own mini PC while you speak, and nowhere else. It writes down your words, and then the recording is gone from both.';
function simView(r) {
  const set = simSet(), parts = partsOf(set.case), chosen = parts[set.part] ? [parts[set.part]] : parts;
  if (r.phase === 'setup' && Recorder.live) return `<h1>Does it hear you?</h1><p>The speech hasn’t started, so any sound now is yours. Say a few words and watch the bar.</p>
    ${micSign('', 'Microphone on. Say a few words and watch the bar move.')}${button('simecho', 'Hear yourself back', 'small')}${micChoice()}
    <p>Keep the phone within arm’s reach. Without headphones, some of the speech can get into the recording.</p><p>${Mini.set ? 'Your mini PC writes down your words during the speech, and they’re checked here at the end.' : 'The app doesn’t check your words here. You listen back, and you mark what you lost.'}</p>
    <div class="foot">${button('simstart', 'Start the speech', 'main')}${button('simback', 'Back', 'quiet')}</div>`;
  if (r.phase === 'setup' || r.phase === 'ready') {
    const mins = chosen.reduce((n, p) => n + p.cuts.reduce((m, c) => m + secs(c), 0) * p.wpm, 0) / set.pace / 60, past = simRounds(docs());
    return `${boothScene(r)}<h1>Pick your case</h1>${r.phase === 'ready' ? '<p class="note">The speech stopped, so this round starts over.</p>' : ''}${waitingRounds()}
    <div class="stack cases">${caseNames().map(c => { const last = past.filter(p => p.case === c).pop(); return `<button data-do="simcase" data-arg="${esc(c)}" aria-pressed="${c === set.case}"><b>${esc(c)}</b><span>${last ? `Last time you kept ${last.of - last.lost} of ${last.of}${last.checked ? '' : ' by your marks'}, at ${last.pace}.` : partsOf(c).map((p, i) => i ? lower(p.part) : p.part).join(', then ')}</span></button>`; }).join('')}</div>
    ${Listen.Api ? `<h3>Mode</h3>${choices('simeasy', [['1', 'Easy, read the speaker'], ['', 'Hard, hear the speaker']], set.easy ? '1' : '')}<p>${set.easy ? 'The speaker’s words run across the screen at the speed you pick, without sound, and yours show up below as you speak. At the end I check them against the speech. An iPhone may send the sound to Apple to turn it into words.' : Mini.set ? 'You hear the speaker, as on the exam. Pick My recording, and your mini PC writes down your words, so I can check them at the end.' : 'You hear the speaker, as on the exam. The app can record you, but it doesn’t write down or check your words here, because an iPhone stops hearing them once the speaker’s voice plays. You listen back, and you mark it.'}</p>` : ''}
    ${byPhone(set.case) ? `<p class="note">${caseNote(parts[0])}</p>` : `<h3>Speech</h3>${choices('simpart', [...parts.map((p, i) => [i, p.part]), [2, 'Both, exam length']], set.part)}`}
    <h3>Speed, in words a minute</h3>${choices('simpace', PACES.map(p => [p, p]), set.pace)}<p>${mins < 1.6 ? 'About a minute and a half' : `About ${half(mins)} minutes`}. Your plan aims for about 120, the exam’s speed.</p>
    ${set.easy ? '' : `<h3>Microphone and décalage</h3>${choices('simhow', Object.entries(HOW).filter(([k]) => k !== 'recording' || Recorder.works && !byPhone(set.case)).map(([k, [name]]) => [k, name]), set.how)}<p>${set.how === 'recording' && Mini.set ? BY_MINI : HOW[set.how][1]}</p>${Recorder.works && !byPhone(set.case) ? miniForm() : ''}
    <h3>Show the words</h3>${choices('simwords', [['', 'No, like the exam'], ['1', 'Yes, to learn']], set.words ? '1' : '')}<p>${set.words ? 'You’ll see the speech as it’s spoken. The bold words were said 2 to 6 seconds ago, so your voice should be right there.' : 'You only listen, as on the exam.'}</p>`}
    <div class="foot">${set.easy ? button('simstart', 'Turn on the microphone and start', 'main') : byPhone(set.case) ? `<p>Your phone’s own voice reads this one, so turn silent mode off. Its speed is close to what you pick, not exact.</p>${button('simstart', 'Start', 'main')}` : Court.sound ? `<p>${set.how === 'recording' ? 'First we check that it hears you. Then the speech starts.' : 'The microphone stays off this round.'}</p>${button('simstart', set.how === 'recording' ? 'Turn on the microphone' : 'Start', 'main')}` : Court.state === 'failed' ? `<p>The speeches didn’t download. Check your signal.</p>${button('simload', 'Try again', 'main')}` : '<p role="status">Getting the speeches. It’s 6 MB, and only this once.</p>'}</div>`;
  }
  const part = scriptOf(r.ids[0]), top = `<p class="count">${esc(part.case)}, ${esc(r.ids.length > 1 ? 'both speeches' : lower(part.part))}. ${r.pace} words a minute.</p>`;
  if (r.phase === 'talk') return `${top}<div class="bar"><i class="a" data-bar style="width:0"></i></div><p class="count" data-left></p>
    <div class="card court">${r.words ? '' : boothScene(r)}<p class="big">Interpret into Spanish, right behind.</p>${r.words ? '<p class="caption" data-words></p>' : ''}${r.how === 'easy' ? `<div class="mic" data-state="${earOfSim(r)[0]}"><p data-ear>${earOfSim(r)[1]}</p></div>${liveBox('es', r.speech)}<button class="small" data-do="simlisten" hidden>Start the microphone again</button>` : micSign('Microphone off. Nothing is recorded this round.')}</div>
    <div class="foot held">${r.how === 'taps' ? '<button class="cue" data-do="simsaid" data-cue data-arg="">Next phrase coming</button>' : ''}<div class="two">${button('simstart', 'Start over', 'quiet')}${button('simstop', 'End here and save', 'quiet')}</div></div>`;
  if (r.phase === 'sent') return `${top}${sentView(r)}`;
  if (r.phase === 'wait') return `${top}<div class="card"><p class="big">${r.how === 'easy' ? 'Getting your last words.' : 'Getting your recording ready.'}</p></div>`;
  if (r.phase === 'listen') { const c = Sim.score.cues[r.at]; return `<p class="count">Your décalage, phrase ${r.at + 1} of ${Sim.score.cues.length}</p><div class="card"><p class="big">Tap when you hear yourself finish saying it.</p><p><b>${esc(c.en)}</b><br><span lang="es" class="es">${esc(c.es)}</span></p>${button('simhear', 'Play from there', 'small')}</div>
    <div class="foot">${button('simthere', 'There', 'main tall', 1)}<div class="two">${button('simthere', 'I didn’t say it', 'plain', '')}${button('simskip', 'Skip the rest', 'plain')}</div></div>`; }
  if (r.phase === 'felt') return `<h1>How far behind were you?</h1><p>Go by how it felt. For a real number, use taps or a recording next time.</p><div class="stack">${[['close', 'Too close, almost word by word'], ['in', 'A few seconds behind, comfortable'], ['behind', 'Falling behind, I had to skip']].map(([k, l]) => button('simfelt', l, 'plain', k)).join('')}</div>`;
  if (r.checks) return checkView(r, { rows: (Sim.score ||= score(r)).lines.map((l, row) => ({ n: l.id, i: l.i, row })), lang: 'es', lead: followLead(r), finish: 'simfinish' });
  const s = Sim.score ||= score(r), n = Object.values(r.missed).reduce((n, m) => n + m.length, 0);
  return `<h1>What did you lose?</h1><p class="note">${{ easy: 'Your phone wrote down no words', recording: 'The app recorded you, and it didn’t write down or check your words' }[r.how] || 'The app didn’t listen to you, so it didn’t check your words'}. You mark this one, and everything counts as kept until you tap it.${Recorder.heard ? ' Hear yourself first, then mark it.' : ''}</p><p>Tap each detail you left out or changed. Another right version counts.</p>
  ${s.lines.map((l, n) => lineToMark(l.id, l.i, n, r.missed, Recorder.heard ? button('simline', 'Hear yourself', 'small', n) : '')).join('')}
  <div class="foot">${button('simfinish', n ? 'See how it went' : 'I kept everything', 'main')}</div>`;
}

// Your headphones may have a microphone of their own, so you see which one is on, and you can try the other.
const micChoice = () => { const now = Recorder.mic.label, more = Recorder.mics.length > 1; return now ? `<h3>Microphone</h3>${more ? `${choices('simmic', Recorder.mics.map(m => [m.label, m.label]), now)}<p>Your phone’s own usually sounds clearer than the one in Bluetooth headphones. Hear yourself with each, and keep the better one.</p>` : `<p>${esc(now)}</p>`}` : ''; };

function followLead(r) { // how much of it your phone really caught
  const { lines, rate } = Sim.score, end = lines.at(-1).at + secs(lines.at(-1).cut), last = r.when.at(-1); return `Your ${r.by === 'mini' ? 'mini PC' : 'phone'} wrote ${plural(r.when.length, 'word')}.${end - last > SLOW * rate ? ` The last one came ${clock(last / rate)} into the speech, so it didn’t hear the rest, or you’d stopped.` : ''}`;
}

function simEnd(xs) {
  const s = simSum(xs), [pace, why] = simNext(s), behind = s.near('behind'), fine = s.near('in'), pair = behind[1] >= 4 && fine[1] >= 4 ? ` Around the phrases where you fell behind, you lost ${behind[0]} of ${behind[1]} details. Where you were in range, ${fine[0]} of ${fine[1]}.` : '';
  return `${boothLast(s)}${keptOf(s, s.checked)}<p>${esc(s.case)}, at ${s.pace} words a minute${s.early ? ', up to where you stopped' : ''}.${s.checked || s.how === 'easy' ? '' : s.how === 'recording' ? ' The app recorded you and didn’t check your words, so this comes from your own marks.' : ' The app didn’t listen to you, so this comes from your own marks.'}</p>
  ${s.timed ? `<h3>Your décalage</h3><p>In range ${s.count('in')} of ${plural(s.timed, 'time')}${s.count('close') ? `, too close ${s.count('close')}` : ''}${s.count('behind') ? `, falling behind ${s.count('behind')}` : ''}${s.count('none') ? `. ${plural(s.count('none'), 'phrase')} not timed` : ''}.${pair}</p>${lagChart(s.lag)}
    <details><summary>See each phrase</summary><ul class="log">${s.lag.map(l => `<li><b>${l.s == null ? '–' : `${l.s} s`}</b><span>${esc(l.en)}</span><i>${LAG[l.state]}</i></li>`).join('')}</ul></details><p class="count">${s.how === 'easy' ? 'Timed by when your phone wrote each phrase, so you were really a little closer.' : s.checked ? 'Timed by when you finished each phrase in your recording.' : 'Timed by your taps, so read it to about half a second.'}</p>`
  : s.felt ? `<p>It felt ${{ close: 'too close', in: 'comfortable', behind: 'like falling behind' }[s.felt]}. That’s your impression, not a measurement.</p>` : ['off', 'easy'].includes(s.how) ? '' : `<p>${s.checked ? 'None of the timed phrases came through' : 'There were no taps'}, so there’s no décalage for this round.</p>`}
  <h3>Next</h3><p>${why}</p>
  ${s.how === 'easy' ? '<p class="count">Easy rounds stay out of your simultaneous records.</p>' : ''}
  ${wonBack(s)}
  ${waitingRounds()}
  ${S.run.i == null ? endFoot(button('simagain', `Again at ${pace}`, 'main', pace)) : `<div class="foot">${OWN_MARKS}</div>`}`;
}

const simTool = () => { Court.load(); return { now: { t: 'sim' }, phase: 'setup' }; }, setSim = change => { S.sim = { ...simSet(), ...change }; keep(); draw(); };
const simActs = {
  sim() { openGame('Simultaneous', { t: 'sim' }, simTool()); },
  simhere() { go({ run: { ...S.run, ...simTool() } }); }, simload() { Court.load(); draw(); }, simstart: startSim, simback() { Recorder.drop(); Awake.let(); draw(); }, simstop: simStop, simlisten: hearEasy, simeasy: v => setSim({ easy: !!v }),
  async simecho() { const mine = await Recorder.turn(); Voice.start(mine, 1, { otherwise: () => say('It didn’t play. Tap once more.') }); },
  async simmic(name) { S.sim = { ...simSet(), mic: name }; try { await Recorder.startBest(name); } catch { Recorder.drop(); } draw(); },
  simcase: c => setSim({ case: c }), simpart: n => setSim({ part: +n }), simpace: n => setSim({ pace: +n }), simhow: how => setSim({ how }), simwords: v => setSim({ words: !!v }),
  simsaid(n, el) { if (el.classList.contains('on')) { said(+n); el.classList.remove('on'); el.innerHTML = 'Got it'; } },
  simhear: hearCue, simthere: there, simskip() { Voice.hush(); S.run.phase = 'mark'; go({}); }, simfelt(k) { S.run.felt = k; S.run.phase = 'mark'; go({}); },
  simnext() { simActs.sim(); }, simsee(name) { openWords(Mini.find(name)); }, simretry(name) { Mini.again(Mini.find(name)); draw(); },
  simself() { const r = S.run, round = Mini.find(r.mini); if (round) { r.sec = round.about.run.sec; Mini.forget(round); } delete r.mini; r.phase = 'mark'; if (!Recorder.blob) return go({}); r.phase = 'wait'; draw(); Recorder.read().then(() => { r.phase = 'listen'; r.at = 0; }, () => { r.phase = 'mark'; }).then(() => S.run === r && go({})); },
  async miniconnect() { say('Trying your mini PC…'); try { await Mini.connect(S.form['mini-name'] || '', S.form['mini-code'] || ''); delete S.form['mini-name']; delete S.form['mini-code']; go({}); say('Your mini PC is connected.'); } catch (e) { say(NOT_IN[e.message] || 'No answer from your mini PC. Check that the listener is running there, and that Tailscale is on and Mullvad off on this phone.'); } },
  minileave() { Mini.leave(); draw(); say('Your mini PC is disconnected. Rounds that were waiting stay on this phone.'); },
  simline(n, el) { const l = Sim.score.lines[n], at = inRecording(l.at); Recorder.hear(at + 1, at + secs(l.cut) / Sim.score.rate + 5, { begun: () => Voice.light(el) }); },
  simfinish: simFinish, simagain(pace) { S.sim = { ...simSet(), pace: +pace }; simActs.sim(); },
};
