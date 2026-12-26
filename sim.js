// Simultaneous: you choose a case and a speed, interpret over the speech, then see your décalage and what you lost.
// Décalage is timed on real phrases: from the moment the speaker finishes one to your tap when you've said it, live or while hearing your own recording, or to when your phone wrote it down.
const PACES = [80, 100, 120, 140, 160], RANGE = [2, 6]; // words a minute; seconds behind the speaker
const speeches = () => [...COURT.parts, ...Cases.speeches], caseNames = () => [...new Set(speeches().map(p => p.case))], Court = tape(COURT.file);
const partsOf = name => speeches().filter(p => p.case === name), byPhone = name => partsOf(name).some(p => p.kind === 'book'); // a case from your books has no recording, so the phone reads it
function simSet() { const set = { case: '', part: 0, pace: 100, how: 'taps', words: false, ...S.sim }; if (!partsOf(set.case).length) set.case = caseNames()[0]; if (byPhone(set.case) && MIC.includes(set.how) || set.how === 'follow' && !Listen.Api) set.how = 'taps'; return set; }
const MIC = ['recording', 'follow'], secs = ([from, to]) => (to - from) / BYTES;
const isSim = r => r.now?.t === 'sim';

// The whole round on one clock: when each line starts, and each phrase to time, in seconds of the recording.
function score(r) {
  const parts = r.ids.map(scriptOf), lines = parts.flatMap(p => p.lines.map((_, i) => ({ id: p.id, i, cut: p.cuts[i], cue: p.cues[i], text: plain(p.lines[i][1]) }))); let at = 0;
  for (const l of lines) { l.at = at; at += secs(l.cut); }
  const cues = lines.flatMap((l, n) => l.cue ? [{ n, k: l.cue[0], at: l.at + l.cue[1], en: details(l.id, l.i)[l.cue[0]].text, es: answerParts(lineOf(l.id, l.i).answer).find(p => p.k === l.cue[0]).text }] : []);
  const upto = r.upto ?? lines.length; // you can stop before the end, and then only what you got to counts
  return { lines: lines.slice(0, upto), cues: cues.filter(c => c.n < upto), length: at, rate: r.pace / (lines.reduce((n, l) => n + l.text.split(' ').length, 0) / at * 60) };
}

const Sim = { score: null, words: [], over: 0, offset: null, heard: null, now() { return this.over ? this.score.length + (Date.now() - this.over) / 1000 * this.score.rate : this.byPhone ? Reader.now() : Voice.player.currentTime; } };

async function startSim() {
  const r = S.run, set = simSet(), parts = partsOf(set.case); Sim.byPhone = byPhone(set.case); if (!Sim.byPhone && !Court.sound) return Court.load();
  Awake.hold(); Voice.hush(); if (r.phase === 'talk' || set.how !== 'recording') Recorder.drop(); if (r.phase === 'talk' || set.how !== 'follow') Listen.cancel();
  if (set.how === 'follow' && !Listen.live) { r.phase = 'setup'; return tryWords(r); }
  if (set.how === 'recording' && !Recorder.live) { // first the microphone, while any sound is yours, and the speech at your next tap
    try { await Recorder.startBest(set.mic); } catch { S.sim = { ...set, how: 'taps' }; say('Your phone didn’t let this app use the microphone, so I went back to taps.'); }
    r.phase = 'setup'; return go({});
  }
  Object.assign(r, { ids: (parts[set.part] ? [parts[set.part]] : parts).map(p => p.id), pace: set.pace, how: set.how, words: set.words, lag: {}, missed: {}, felt: '', cue: 0, upto: null, checks: null, heard: null, speech: '', when: [], fresh: Date.now() }); if (r.how === 'follow') Listen.afresh(); // the try before the speech doesn’t count
  r.hidden = r.ids.flatMap(id => hiding()(id));
  Object.assign(Sim, { score: score(r), over: 0, offset: null });
  r.phase = 'talk'; go({});
  const heard = {
    ended() { if (S.run === r && r.phase === 'talk') Sim.over = Date.now(); }, // you're still a few seconds behind, so finish your sentence
    otherwise() { if (S.run !== r) return; Recorder.stop(); Listen.cancel(); if (MIC.includes(r.how)) S.sim = { ...set, how: 'taps' }; r.phase = 'setup'; go({}); say(MIC.includes(r.how) ? 'Your phone stopped the speech while its microphone was on. Start again with taps.' : 'The sound didn’t start. Tap to try again.'); },
  };
  Sim.byPhone ? Reader.play(Sim.score, r.pace, heard) : Court.play(Sim.score.lines.map(l => l.cut), Sim.score.rate, heard);
}
async function simDone() {
  const r = S.run; Sim.over = 0; r.phase = 'wait'; if (r.how === 'follow') { draw(); Listen.stop(); await Sim.written; if (S.run !== r) return; r.log = Listen.how.log; } Voice.hush(); Awake.let(); await Recorder.stop(); draw();
  r.phase = r.how === 'off' ? 'felt' : 'mark'; if (r.how === 'follow') compare(r);
  if (r.how === 'recording') try { // read it at once, so any second of it can be played back exactly
    await Recorder.read(); r.phase = 'listen'; r.at = 0;
  } catch { say('I couldn’t read the recording, so there’s no décalage this time.'); }
  if (S.run === r) go({});
}

// You stop early: what the speaker finished at least three seconds ago counts, because you're still behind.
function simStop() {
  const r = S.run, { lines, rate } = Sim.score, reached = lines.filter(l => l.at + secs(l.cut) + 3 * rate <= Sim.now()).length; if (!reached) return say('Wait for the first sentence to end, and then you can stop.');
  r.upto = reached; Sim.score = score(r); return simDone();
}

/* Following your words ------------------------------------------------------ */

// Your phone starts listening once, before the speech, and goes on through it, because an iPhone may hear nothing when listening starts after a sound.
function tryWords(r) {
  Sim.words = []; r.phase = 'setup';
  Sim.written = new Promise(ok => Listen.start('es', { limit: 20 * 60000, changed: () => r.phase === 'setup' && draw(), hear: text => wrote(r, text), done([text]) { wrote(r, text); ok(); if (S.run === r && r.phase === 'setup') draw(); }, fail(why) { ok(); if (S.run === r && r.phase === 'setup') { go({}); say(/not-allowed/.test(why) ? 'Your phone didn’t let this app listen. My recording may still work.' : 'No words came through. Try again, or pick My recording.'); } } }));
  go({});
}
// Every word gets the time it came in.
function wrote(r, text) {
  Sim.words = text.split(' '); if (S.run !== r) return; r.fresh = Date.now(); if (r.phase === 'setup') { const el = $('[data-mine]'); if (el) el.textContent = text; return; }
  const t = Sim.now(), n = Sim.words.length; r.speech = text; while (r.when.length < n) r.when.push(t); r.when.length = n;
}
const SLOW = 20; // seconds behind the speaker, after which it can't be the same phrase any more
function compare(r) { // at the end: your words against the speech, and how long after the speaker your phone wrote each timed phrase
  const { lines, cues, rate } = Sim.score; if (!r.speech) return;
  const list = lines.flatMap((l, row) => l.i ? [] : phrases(l.id, lines.filter(x => x.id === l.id).map(x => x.i), 'es').map(p => ({ ...p, row: row + p.i }))), place = wordPlaces(r.speech.split(' '), 'es'), { heard } = follow(tokens(r.speech, 'es'), list, 'es');
  cues.forEach((c, n) => { const at = r.when[place.findIndex(p => p >= heard[list.findIndex(p => p.row === c.n && p.k === c.k)])], back = (at - c.at) / rate; if (back >= 0 && back < SLOW) r.lag[n] = half(back); });
  r.heard = sorted(r.speech, lines.map((l, row) => ({ n: l.id, i: l.i, row })), list, 'es'); r.checks = unheard(r.heard);
}
function earOfSim(r) { // what the sign says while the speaker goes on
  if (!Listen.live) return ['lost', 'Your phone stopped writing your words. Finish the speech and mark it yourself, or stop here.'];
  if (!Listen.ready) return ['quiet', 'Your phone is turning its microphone back on.'];
  return Date.now() - r.fresh > 8000 ? ['quiet', 'No new words are coming in. If you’re speaking, your phone isn’t writing them down.'] : ['on', r.when.length ? `Following your words, ${r.when.length} so far.` : 'Listening for your words.'];
}

function simBeat() { // while the speech runs, only these pieces of the screen change
  const r = S.run; if (!r || !isSim(r) || r.phase !== 'talk' || !Sim.score) return;
  const { cues, lines, length, rate } = Sim.score, t = Sim.now(), left = Math.max(0, (length - t) / rate);
  if (Sim.offset === null && t > .15 && Recorder.live) Sim.offset = (performance.now() - Recorder.began) / 1000 - t / rate;
  if (Sim.over && Date.now() - Sim.over > 6000) return simDone();
  $('[data-bar]').style.width = Math.min(100, t / length * 100) + '%'; $('[data-left]').textContent = Sim.over ? 'The speaker is done. Finish your sentence.' : `${clock(left)} left`;
  if (r.how === 'taps') { const n = cues.findLastIndex(c => c.at <= t), show = n >= 0 && !(n in r.lag) && (t - cues[n].at) / rate < 12 ? n : -1, el = $('[data-cue]'); if (el.dataset.arg !== String(show)) { el.dataset.arg = show; el.classList.toggle('on', show >= 0); el.innerHTML = show >= 0 ? `Tap once you’ve said<b>“${esc(cues[show].en)}”</b>` : 'Next phrase coming'; } }
  if (r.how === 'follow') { const [state, text] = earOfSim(r), sign = $('[data-ear]'); if (sign.textContent !== text) { sign.textContent = text; sign.parentNode.dataset.state = state; } $('[data-mine]').textContent = r.speech.split(' ').slice(-8).join(' '); }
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
  openIn(r).forEach(c => (r.missed[c.row] ||= []).push(c.k));
  for (const id of r.ids) {
    const mine = s.lines.map((l, n) => [l, n]).filter(([l]) => l.id === id); if (!mine.length) continue; const lines = Object.fromEntries(mine.map(([l, n]) => [l.i, r.missed[n] || []])), words = courtWords(id, lines);
    Object.assign(marks, lostCards(words));
    out.push({ t: 'script', n: id, mode: 'sim', pick: 'sim', added: 0, repeats: 0, lines, pace: r.pace, how: r.how, felt: r.felt, ...(r.upto != null ? { upto: r.upto } : {}),
      lag: r.how === 'off' ? [] : s.cues.map((c, i) => [c, i]).filter(([c]) => s.lines[c.n].id === id).map(([c, i]) => [s.lines[c.n].i, r.lag[i] ?? null]), ...words });
  }
  r.marks = marks; r.results.push(...out); finishTool(); lastWord('Mr. Okafor', mostly(simSum(out)));
}

/* Reading a round ---------------------------------------------------------- */

const lagState = s => s == null ? 'none' : s < RANGE[0] ? 'close' : s > RANGE[1] ? 'behind' : 'in';
const LAG = { in: 'In range', close: 'Too close', behind: 'Falling behind', none: 'No tap' };
const simRounds = all => byTime(all).filter(d => d.results?.some(x => x.mode === 'sim' && scriptOf(x.n))).map(d => ({ day: d.day, ...simSum(d.results.filter(x => x.mode === 'sim' && scriptOf(x.n))) }));
// Lost details are counted on the line of each timed phrase and the line after it, because a slip often lands a few seconds late.
function simSum(xs) {
  const lag = xs.flatMap(x => x.lag.map(([i, s]) => ({ i, s, en: details(x.n, i)[scriptOf(x.n).cues[i][0]].text, state: lagState(s), near: [i, i + 1].filter(j => x.lines[j]).map(j => [x.lines[j].length, details(x.n, j).length]) }))), sums = xs.map(scoreRun);
  const near = state => lag.filter(l => l.state === state).flatMap(l => l.near).reduce((a, [lost, of]) => [a[0] + lost, a[1] + of], [0, 0]), count = state => lag.filter(l => l.state === state).length;
  return { lag, near, count, timed: lag.length - count('none'), of: sums.reduce((n, s) => n + s.of, 0), lost: sums.reduce((n, s) => n + s.lost, 0), pace: xs[0].pace, how: xs[0].how, felt: xs[0].felt, case: scriptOf(xs[0].n).case, dropped: [...new Set(xs.flatMap(x => x.dropped))] };
}
function simNext(s) {
  const share = s.lost / s.of, at = PACES.indexOf(s.pace), often = state => s.timed >= 4 && s.count(state) / s.timed >= 1 / 3;
  if (share > .25 && at > 0) return [PACES[at - 1], 'You lost more than a quarter, so take the same case a little slower.'];
  if (often('behind')) return [s.pace, 'Stay at this speed, and let go of a word sooner when you’re stuck. Falling behind costs you the next sentence.'];
  if (often('close')) return [s.pace, 'Stay at this speed, and wait for the verb before you start. Too close, and English word order leaks into your Spanish.'];
  if (share <= .1 && at < PACES.length - 1) return [PACES[at + 1], `You kept nine out of ten or more, so go up to ${PACES[at + 1]}.`];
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
  recording: ['My recording', 'Records you, after a quick check where you hear yourself back. Put headphones on first if you have them, because they keep the speaker’s voice out of it. Afterwards you tap where you hear yourself say each phrase. The recording stays on this phone and is gone when you close the round. It isn’t turned into words.'],
  follow: ['Follow my words, on trial', 'Your phone writes down your Spanish while the speaker goes on, and at the end you see what it heard and what it didn’t. It isn’t recorded, and an iPhone may send the sound to Apple to turn it into words. It’s on trial because an iPhone may stop writing while a speech plays. You try it first, and the screen says if it stops.'],
  off: ['Off', 'Just interpret. At the end you say how it felt, and that isn’t a measurement. The microphone stays off.'],
};
function simView(r) {
  const set = simSet(), parts = partsOf(set.case), chosen = parts[set.part] ? [parts[set.part]] : parts;
  if (r.phase === 'setup' && Listen.live) return wordsCheck();
  if (r.phase === 'setup' && Recorder.live) return `<h1>Does it hear you?</h1><p>The speech hasn’t started, so any sound now is yours. Say a few words and watch the bar.</p>
    ${micSign('', 'Microphone on. Say a few words and watch the bar move.')}${button('simecho', 'Hear yourself back', 'small')}${micChoice()}
    <p>Keep the phone within arm’s reach. Without headphones, some of the speech can get into the recording.</p><p>The app doesn’t check your words here. You listen back, and you mark what you lost.</p>
    <div class="foot">${button('simstart', 'Start the speech', 'main')}${button('simback', 'Back', 'quiet')}</div>`;
  if (r.phase === 'setup' || r.phase === 'ready') {
    const mins = chosen.reduce((n, p) => n + p.cuts.reduce((m, c) => m + secs(c), 0) * p.wpm, 0) / set.pace / 60, past = simRounds(docs());
    return `${boothScene(r)}<h1>Pick your case</h1>${r.phase === 'ready' ? '<p class="note">The speech stopped, so this round starts over.</p>' : ''}
    <div class="stack cases">${caseNames().map(c => { const last = past.filter(p => p.case === c).pop(); return `<button data-do="simcase" data-arg="${esc(c)}" aria-pressed="${c === set.case}"><b>${esc(c)}</b><span>${last ? `Last time you kept ${last.of - last.lost} of ${last.of} at ${last.pace}.` : partsOf(c).map((p, i) => i ? lower(p.part) : p.part).join(', then ')}</span></button>`; }).join('')}</div>
    ${byPhone(set.case) ? `<p class="note">${caseNote(parts[0])}</p>` : `<h3>Speech</h3>${choices('simpart', [...parts.map((p, i) => [i, p.part]), [2, 'Both, exam length']], set.part)}`}
    <h3>Speed, in words a minute</h3>${choices('simpace', PACES.map(p => [p, p]), set.pace)}<p>${mins < 1.6 ? 'About a minute and a half' : `About ${half(mins)} minutes`}. Your plan aims for about 120, the exam’s speed.</p>
    <h3>Microphone and décalage</h3>${choices('simhow', Object.entries(HOW).filter(([k]) => !MIC.includes(k) || (k === 'follow' ? Listen.Api : Recorder.works) && !byPhone(set.case)).map(([k, [name]]) => [k, name]), set.how)}<p>${HOW[set.how][1]}</p>
    <h3>Show the words</h3>${choices('simwords', [['', 'No, like the exam'], ['1', 'Yes, to learn']], set.words ? '1' : '')}<p>${set.words ? 'You’ll see the speech as it’s spoken. The bold words were said 2 to 6 seconds ago, so your voice should be right there.' : 'You only listen, as on the exam.'}</p>
    <div class="foot">${byPhone(set.case) ? `<p>Your phone’s own voice reads this one, so turn silent mode off. Its speed is close to what you pick, not exact.</p>${button('simstart', 'Start', 'main')}` : Court.sound ? `<p>${MIC.includes(set.how) ? 'First we check that it hears you. Then the speech starts.' : 'The microphone stays off this round.'}</p>${button('simstart', MIC.includes(set.how) ? 'Turn on the microphone' : 'Start', 'main')}` : Court.state === 'failed' ? `<p>The speeches didn’t download. Check your signal.</p>${button('simload', 'Try again', 'main')}` : '<p role="status">Getting the speeches. It’s 6 MB, and only this once.</p>'}</div>`;
  }
  const part = scriptOf(r.ids[0]), top = `<p class="count">${esc(part.case)}, ${esc(r.ids.length > 1 ? 'both speeches' : lower(part.part))}. ${r.pace} words a minute.</p>`;
  if (r.phase === 'talk') return `${top}<div class="bar"><i class="a" data-bar style="width:0"></i></div><p class="count" data-left></p>
    <div class="card court">${r.words ? '' : boothScene(r)}<p class="big">Interpret into Spanish, right behind.</p>${r.words ? '<p class="caption" data-words></p>' : ''}${r.how === 'follow' ? `<div class="mic" data-state="${earOfSim(r)[0]}"><p data-ear>${earOfSim(r)[1]}</p><small lang="es" data-mine></small></div>` : micSign('Microphone off. Nothing is recorded this round.')}</div>
    <div class="foot held">${r.how === 'taps' ? '<button class="cue" data-do="simsaid" data-cue data-arg="">Next phrase coming</button>' : ''}<div class="two">${button('simstart', 'Start over', 'quiet')}${button('simstop', 'Stop here and see', 'quiet')}</div></div>`;
  if (r.phase === 'wait') return `${top}<div class="card"><p class="big">${r.how === 'follow' ? 'Getting your last words.' : 'Getting your recording ready.'}</p></div>`;
  if (r.phase === 'listen') { const c = Sim.score.cues[r.at]; return `<p class="count">Your décalage, phrase ${r.at + 1} of ${Sim.score.cues.length}</p><div class="card"><p class="big">Tap when you hear yourself finish saying it.</p><p><b>${esc(c.en)}</b><br><span lang="es" class="es">${esc(c.es)}</span></p>${button('simhear', 'Play from there', 'small')}</div>
    <div class="foot">${button('simthere', 'There', 'main tall', 1)}<div class="two">${button('simthere', 'I didn’t say it', 'plain', '')}${button('simskip', 'Skip the rest', 'plain')}</div></div>`; }
  if (r.phase === 'felt') return `<h1>How far behind were you?</h1><p>Go by how it felt. For a real number, use taps or a recording next time.</p><div class="stack">${[['close', 'Too close, almost word by word'], ['in', 'A few seconds behind, comfortable'], ['behind', 'Falling behind, I had to skip']].map(([k, l]) => button('simfelt', l, 'plain', k)).join('')}</div>`;
  if (r.checks) return checkView(r, { rows: (Sim.score ||= score(r)).lines.map((l, row) => ({ n: l.id, i: l.i, row })), lang: 'es', lead: followLead(r), finish: 'simfinish' });
  const s = Sim.score ||= score(r), n = Object.values(r.missed).reduce((n, m) => n + m.length, 0);
  return `<h1>What did you lose?</h1>${r.how === 'follow' ? `<p class="note">Your phone wrote down no words once the speech started, so mark this one yourself. My recording is the safer choice for now.</p><details><summary>What your phone did</summary><p>${esc((r.log || []).join(', '))}</p></details>` : ''}<p>Tap each detail you left out or changed. Another right version counts.</p>
  ${s.lines.map((l, n) => lineToMark(l.id, l.i, n, r.missed, Recorder.heard ? button('simline', 'Hear yourself', 'small', n) : '')).join('')}
  <div class="foot">${button('simfinish', n ? 'See how it went' : 'I kept everything', 'main')}</div>`;
}

// Your headphones may have a microphone of their own, so you see which one is on, and you can try the other.
const micChoice = () => { const now = Recorder.mic.label, more = Recorder.mics.length > 1; return now ? `<h3>Microphone</h3>${more ? `${choices('simmic', Recorder.mics.map(m => [m.label, m.label]), now)}<p>Your phone’s own usually sounds clearer than the one in Bluetooth headphones. Hear yourself with each, and keep the better one.</p>` : `<p>${esc(now)}</p>`}` : ''; };
const wordsCheck = () => `<h1>Does it write what you say?</h1><p>The speech hasn’t started. Say a sentence in Spanish, and look for your words here.</p>
  <div class="mic" data-state="${Listen.ready ? Listen.quiet ? 'quiet' : 'on' : 'off'}"><p role="status">${Listen.ready ? Listen.quiet ? 'No words yet.' : 'Go ahead, it’s listening.' : 'Turning the microphone on…'}</p></div><p class="big" lang="es" data-mine>${esc(Sim.words.join(' '))}</p>${Listen.quiet ? button('simlisten', 'Start the microphone again', 'small') : ''}
  <p>Do your words come out well? Then start the speech and keep speaking. If they stay away or come out wrong, take your headphones off, or go back and pick My recording.</p>
  <div class="foot">${button('simstart', 'Start the speech', 'main')}${button('simback', 'Back', 'quiet')}</div>`;
function followLead(r) { // how much of it your phone really caught
  const { lines, rate } = Sim.score, end = lines.at(-1).at + secs(lines.at(-1).cut), last = r.when.at(-1); return `Your phone wrote ${plural(r.when.length, 'word')}.${end - last > SLOW * rate ? ` The last one came ${clock(last / rate)} into the speech, so it didn’t hear the rest, or you’d stopped.` : ''}`;
}

function simEnd(xs) {
  const s = simSum(xs), [pace, why] = simNext(s), behind = s.near('behind'), fine = s.near('in'), pair = behind[1] >= 4 && fine[1] >= 4 ? ` Around the phrases where you fell behind, you lost ${behind[0]} of ${behind[1]} details. Where you were in range, ${fine[0]} of ${fine[1]}.` : '';
  return `${boothLast(s)}<h1>You kept ${s.of - s.lost} of ${s.of} details.</h1><p>${esc(s.case)}, at ${s.pace} words a minute${xs.some(x => x.upto != null) ? ', up to where you stopped' : ''}.</p>
  ${s.timed ? `<h3>Your décalage</h3><p>In range ${s.count('in')} of ${plural(s.timed, 'time')}${s.count('close') ? `, too close ${s.count('close')}` : ''}${s.count('behind') ? `, falling behind ${s.count('behind')}` : ''}${s.count('none') ? `. ${plural(s.count('none'), 'phrase')} not timed` : ''}.${pair}</p>${lagChart(s.lag)}
    <details><summary>See each phrase</summary><ul class="log">${s.lag.map(l => `<li><b>${l.s == null ? '–' : `${l.s} s`}</b><span>${esc(l.en)}</span><i>${LAG[l.state]}</i></li>`).join('')}</ul></details><p class="count">${s.how === 'follow' ? 'Timed by when your phone wrote each phrase, so you were really a little closer.' : 'Timed by your taps, so read it to about half a second.'}</p>`
  : s.felt ? `<p>It felt ${{ close: 'too close', in: 'comfortable', behind: 'like falling behind' }[s.felt]}. That’s your impression, not a measurement.</p>` : s.how === 'off' || s.how === 'follow' ? '' : '<p>There were no taps, so there’s no décalage for this round.</p>'}
  <h3>Next</h3><p>${why}</p>
  ${wonBack(s)}
  ${S.run.i == null ? endFoot(button('simagain', `Again at ${pace}`, 'main', pace)) : `<div class="foot">${OWN_MARKS}</div>`}`;
}

const simTool = () => { Court.load(); return { now: { t: 'sim' }, phase: 'setup' }; }, setSim = change => { S.sim = { ...simSet(), ...change }; keep(); draw(); };
const simActs = {
  sim() { openGame('Simultaneous', { t: 'sim' }, simTool()); },
  simhere() { go({ run: { ...S.run, ...simTool() } }); }, simload() { Court.load(); draw(); }, simstart: startSim, simback() { Recorder.drop(); Listen.cancel(); Awake.let(); draw(); }, simstop: simStop, simlisten: () => tryWords(S.run),
  async simecho() { const mine = await Recorder.turn(); Voice.start(mine, 1, { otherwise: () => say('It didn’t play. Tap once more.') }); },
  async simmic(name) { S.sim = { ...simSet(), mic: name }; try { await Recorder.startBest(name); } catch { Recorder.drop(); } draw(); },
  simcase: c => setSim({ case: c }), simpart: n => setSim({ part: +n }), simpace: n => setSim({ pace: +n }), simhow: how => setSim({ how }), simwords: v => setSim({ words: !!v }),
  simsaid(n, el) { if (el.classList.contains('on')) { said(+n); el.classList.remove('on'); el.innerHTML = 'Got it'; } },
  simhear: hearCue, simthere: there, simskip() { Voice.hush(); S.run.phase = 'mark'; go({}); }, simfelt(k) { S.run.felt = k; S.run.phase = 'mark'; go({}); },
  simline(n, el) { const l = Sim.score.lines[n], at = inRecording(l.at); Recorder.hear(at + 1, at + secs(l.cut) / Sim.score.rate + 5, { begun: () => Voice.light(el) }); },
  simfinish: simFinish, simagain(pace) { S.sim = { ...simSet(), pace: +pace }; simActs.sim(); },
};
