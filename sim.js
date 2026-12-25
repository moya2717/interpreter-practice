// Simultaneous: you choose a case and a speed, interpret over the speech, then see your décalage and what you lost.
// Décalage is timed on real phrases: from the moment the speaker finishes one to your tap when you've said it, live or while hearing your own recording.
const PACES = [80, 100, 120, 140, 160], RANGE = [2, 6]; // words a minute; seconds behind the speaker
const CASES = [...new Set(COURT.parts.map(p => p.case))], Court = tape(COURT.file);
const partsOf = name => COURT.parts.filter(p => p.case === name), simSet = () => ({ case: CASES[0], part: 0, pace: 100, how: 'taps', words: false, ...S.sim });
const secs = ([from, to]) => (to - from) / 3000; // the recordings hold 3,000 bytes a second
const isSim = r => r.now?.t === 'sim';

// The whole round on one clock: when each line starts, and each phrase to time, in seconds of the recording.
function score(r) {
  const parts = r.ids.map(scriptOf), lines = parts.flatMap(p => p.lines.map((_, i) => ({ id: p.id, i, cut: p.cuts[i], cue: p.cues[i], text: plain(p.lines[i][1]) }))); let at = 0;
  for (const l of lines) { l.at = at; at += secs(l.cut); }
  const cues = lines.flatMap((l, n) => l.cue ? [{ n, at: l.at + l.cue[1], en: details(l.id, l.i)[l.cue[0]].text, es: answerParts(lineOf(l.id, l.i).answer).find(p => p.k === l.cue[0]).text }] : []);
  return { lines, cues, length: at, rate: r.pace / (lines.reduce((n, l) => n + l.text.split(' ').length, 0) / at * 60) };
}

const Sim = { score: null, over: 0, offset: null, heard: null, now() { return this.over ? this.score.length + (Date.now() - this.over) / 1000 * this.score.rate : Voice.player.currentTime; } };

async function startSim() {
  const r = S.run, set = simSet(), parts = partsOf(set.case); if (!Court.sound) return Court.load();
  Object.assign(r, { ids: (parts[set.part] ? [parts[set.part]] : parts).map(p => p.id), pace: set.pace, how: set.how, words: set.words, lag: {}, missed: {}, felt: '', cue: 0 });
  Object.assign(Sim, { score: score(r), over: 0, offset: null, heard: null });
  Voice.hush(); await Recorder.stop(); Recorder.clear();
  if (r.how === 'recording') try { await Recorder.start(); } catch { r.how = 'taps'; say('Your phone won’t record here, so time it with taps this round.'); }
  r.phase = 'talk'; go({});
  Court.play(Sim.score.lines.map(l => l.cut), Sim.score.rate, {
    ended() { if (S.run === r && r.phase === 'talk') Sim.over = Date.now(); }, // you're still a few seconds behind, so finish your sentence
    otherwise() { if (S.run !== r) return; Recorder.stop(); if (r.how === 'recording') { S.sim = { ...set, how: 'taps' }; } r.phase = 'setup'; go({}); say(r.how === 'recording' ? 'Your phone stopped the speech while recording. Start again with taps.' : 'The sound didn’t start. Tap to try again.'); },
  });
}
async function simDone() {
  const r = S.run; Sim.over = 0; r.phase = 'wait'; Voice.hush(); await Recorder.stop(); draw();
  r.phase = r.how === 'off' ? 'felt' : 'mark';
  if (r.how === 'recording') try { // read it at once, so any second of it can be played back exactly
    Sim.heard = await new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 16000).decodeAudioData(await Recorder.blob.arrayBuffer()); r.phase = 'listen'; r.at = 0;
  } catch { say('I couldn’t read the recording, so there’s no décalage this time.'); }
  if (S.run === r) go({});
}

setInterval(() => { // while the speech runs, only these pieces of the screen change
  const r = S.run; if (!r || !isSim(r) || r.phase !== 'talk' || !Sim.score) return;
  const { cues, lines, length, rate } = Sim.score, t = Sim.now(), left = Math.max(0, (length - t) / rate);
  if (Sim.offset === null && t > .15 && Recorder.live) Sim.offset = (performance.now() - Recorder.began) / 1000 - t / rate;
  if (Sim.over && Date.now() - Sim.over > 6000) return simDone();
  $('[data-bar]').style.width = Math.min(100, t / length * 100) + '%'; $('[data-left]').textContent = Sim.over ? 'The speaker is done. Finish your sentence.' : `${clock(left)} left`;
  if (r.how === 'taps') { const n = cues.findLastIndex(c => c.at <= t), show = n >= 0 && !(n in r.lag) && (t - cues[n].at) / rate < 12 ? n : -1, el = $('[data-cue]'); if (el.dataset.arg !== String(show)) { el.dataset.arg = show; el.classList.toggle('on', show >= 0); el.innerHTML = show >= 0 ? `Tap once you’ve said<b>“${esc(cues[show].en)}”</b>` : 'Next phrase coming'; } }
  if (r.words) { // the words the speaker said 2 to 6 seconds ago are where your voice should be
    const n = lines.findLastIndex(l => l.at <= t), near = lines.slice(Math.max(0, n - 1), n + 1).flatMap(l => { const ws = l.text.split(' '), step = (secs(l.cut) - .3) / ws.length; return ws.map((w, i) => [w, l.at + (i + 1) * step]); });
    $('[data-words]').innerHTML = near.filter(([, at]) => at <= t && (t - at) / rate < 11).map(([w, at]) => { const back = (t - at) / rate; return back >= RANGE[0] && back <= RANGE[1] ? `<b>${esc(w)}</b>` : esc(w); }).join(' ');
  }
}, 120);

const half = s => Math.round(s * 2) / 2;
function said(n) { const c = Sim.score.cues[n]; if (!c) return; S.run.lag[n] = half(Math.max(0, (Sim.now() - c.at) / Sim.score.rate)); keep(); }

// A stretch of your own recording, cut out as its own small sound.
function hearSelf(from, to, more) {
  const rate = Sim.heard.sampleRate, part = Sim.heard.getChannelData(0).subarray(Math.max(0, from * rate | 0), Math.max(1, to * rate | 0)), out = new DataView(new ArrayBuffer(44 + part.length * 2)), text = (at, s) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); out.setUint32(4, 36 + part.length * 2, true); text(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); text(36, 'data'); out.setUint32(40, part.length * 2, true);
  part.forEach((v, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  Voice.start(new Blob([out], { type: 'audio/wav' }), 1, { otherwise: () => say('It didn’t play. Tap once more.'), ...more });
}
const inRecording = at => Math.max(0, Sim.offset || 0) + at / Sim.score.rate;
const LEAD = .5; // each stretch starts half a second before the speaker finishes the phrase
function hearCue() { const at = inRecording(Sim.score.cues[S.run.at].at); hearSelf(at - LEAD, at + 10); }
function there(yes) {
  const r = S.run; r.lag[r.at] = yes ? half(Math.max(0, Voice.player.currentTime - LEAD)) : null; Voice.hush();
  if (r.at + 1 < Sim.score.cues.length) { r.at++; go({}); hearCue(); } else { r.phase = 'mark'; go({}); }
}

function simFinish() {
  const r = S.run, s = Sim.score ||= score(r), out = [], marks = {};
  for (const id of r.ids) {
    const mine = s.lines.map((l, n) => [l, n]).filter(([l]) => l.id === id), terms = mine.flatMap(([l, n]) => details(id, l.i).map((d, k) => d.term && [d.term, !(r.missed[n] || []).includes(k)])).filter(Boolean), dropped = [...new Set(terms.filter(([, ok]) => !ok).map(([t]) => t))];
    dropped.forEach(t => marks[t] = 0);
    out.push({ t: 'script', n: id, mode: 'sim', pick: 'sim', added: 0, repeats: 0, lines: Object.fromEntries(mine.map(([l, n]) => [l.i, r.missed[n] || []])), pace: r.pace, how: r.how, felt: r.felt,
      lag: r.how === 'off' ? [] : s.cues.map((c, i) => [c, i]).filter(([c]) => s.lines[c.n].id === id).map(([c, i]) => [s.lines[c.n].i, r.lag[i] ?? null]), kept: [...new Set(terms.map(([t]) => t))].filter(t => !dropped.includes(t)), dropped });
  }
  r.marks = marks; r.results.push(...out); finishTool();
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
  taps: ['Taps', 'When the speaker says a phrase, it lights up. Tap it once you’ve said it in Spanish. No microphone.'],
  recording: ['My recording', 'Wear headphones, so only your voice is recorded. Afterwards you tap where you hear yourself say each phrase. The recording stays on this phone and is gone when you close the round.'],
  off: ['Off', 'Just interpret. At the end you say how it felt, and that isn’t a measurement.'],
};
function simView(r) {
  const set = simSet(), parts = partsOf(set.case), chosen = parts[set.part] ? [parts[set.part]] : parts;
  if (r.phase === 'setup' || r.phase === 'ready') {
    const mins = chosen.reduce((n, p) => n + p.cuts.reduce((m, c) => m + secs(c), 0) * p.wpm, 0) / set.pace / 60, past = simRounds(docs());
    return `<h1>Pick your case</h1>${r.phase === 'ready' ? '<p class="note">The speech stopped, so this round starts over.</p>' : ''}
    <div class="stack cases">${CASES.map(c => { const last = past.filter(p => p.case === c).pop(); return `<button data-do="simcase" data-arg="${esc(c)}" aria-pressed="${c === set.case}"><b>${esc(c)}</b><span>${last ? `Last time you kept ${last.of - last.lost} of ${last.of} at ${last.pace}.` : partsOf(c).map((p, i) => i ? lower(p.part) : p.part).join(', then ')}</span></button>`; }).join('')}</div>
    <h3>Speech</h3>${choices('simpart', [...parts.map((p, i) => [i, p.part]), [2, 'Both, exam length']], set.part)}
    <h3>Speed, in words a minute</h3>${choices('simpace', PACES.map(p => [p, p]), set.pace)}<p>${mins < 1.6 ? 'About a minute and a half' : `About ${half(mins)} minutes`}. Your plan aims for about 120, the exam’s speed.</p>
    <h3>Time your décalage</h3>${choices('simhow', Object.entries(HOW).filter(([k]) => k !== 'recording' || Recorder.works).map(([k, [name]]) => [k, name]), set.how)}<p>${HOW[set.how][1]}</p>
    <h3>Show the words</h3>${choices('simwords', [['', 'No, like the exam'], ['1', 'Yes, to learn']], set.words ? '1' : '')}<p>${set.words ? 'You’ll see the speech as it’s spoken. The bold words were said 2 to 6 seconds ago, so your voice should be right there.' : 'You only listen, as on the exam.'}</p>
    <div class="foot">${Court.sound ? button('simstart', 'Start', 'main') : Court.state === 'failed' ? `<p>The speeches didn’t download. Check your signal.</p>${button('simload', 'Try again', 'main')}` : '<p role="status">Getting the speeches. It’s 4 MB, and only this once.</p>'}</div>`;
  }
  const part = scriptOf(r.ids[0]), top = `<p class="count">${esc(part.case)}, ${esc(r.ids.length > 1 ? 'both speeches' : lower(part.part))}. ${r.pace} words a minute.</p>`;
  if (r.phase === 'talk') return `${top}<div class="bar"><i class="a" data-bar style="width:0"></i></div><p class="count" data-left></p>
    <div class="card court"><p class="big">Interpret into Spanish, right behind.</p>${r.words ? '<p class="caption" data-words></p>' : ''}${r.how === 'recording' ? '<p class="count">Recording your voice.</p>' : ''}</div>
    <div class="foot">${r.how === 'taps' ? '<button class="cue" data-do="simsaid" data-cue data-arg="">Next phrase coming</button>' : ''}${button('simstart', 'Start over', 'quiet')}</div>`;
  if (r.phase === 'wait') return `${top}<div class="card"><p class="big">Getting your recording ready.</p></div>`;
  if (r.phase === 'listen') { const c = Sim.score.cues[r.at]; return `<p class="count">Your décalage, phrase ${r.at + 1} of ${Sim.score.cues.length}</p><div class="card"><p class="big">Tap when you hear yourself finish saying it.</p><p><b>${esc(c.en)}</b><br><span lang="es" class="es">${esc(c.es)}</span></p>${button('simhear', 'Play from there', 'small')}</div>
    <div class="foot">${button('simthere', 'There', 'main tall', 1)}<div class="two">${button('simthere', 'I didn’t say it', 'plain', '')}${button('simskip', 'Skip the rest', 'plain')}</div></div>`; }
  if (r.phase === 'felt') return `<h1>How far behind were you?</h1><p>Go by how it felt. For a real number, use taps or a recording next time.</p><div class="stack">${[['close', 'Too close, almost word by word'], ['in', 'A few seconds behind, comfortable'], ['behind', 'Falling behind, I had to skip']].map(([k, l]) => button('simfelt', l, 'plain', k)).join('')}</div>`;
  const s = Sim.score ||= score(r), n = Object.values(r.missed).reduce((n, m) => n + m.length, 0);
  return `<h1>What did you lose?</h1><p>Tap each detail you left out or changed. Another right version counts.</p>
  ${s.lines.map((l, n) => `<div class="said"><p lang="en">${esc(l.text)}</p><p lang="es">${answerParts(lineOf(l.id, l.i).answer).map(p => p.versions ? `<span class="key" role="button" tabindex="0" aria-pressed="${(r.missed[n] || []).includes(p.k)}" data-do="simlost" data-arg="${n}:${p.k}">${esc(p.text)}</span>` : esc(p.text)).join('')}</p><div data-help>${lineHelp(l.id, l.i, answerParts(lineOf(l.id, l.i).answer), r.missed[n] || [], 'es')}</div>${Sim.heard ? button('simline', 'Hear yourself', 'small', n) : ''}</div>`).join('')}
  <div class="foot">${button('simfinish', n ? 'See how it went' : 'I kept everything', 'main')}</div>`;
}

function simEnd(xs) {
  const s = simSum(xs), [pace, why] = simNext(s), behind = s.near('behind'), fine = s.near('in'), pair = behind[1] >= 4 && fine[1] >= 4 ? ` Around the phrases where you fell behind, you lost ${behind[0]} of ${behind[1]} details. Where you were in range, ${fine[0]} of ${fine[1]}.` : '';
  return `<h1>You kept ${s.of - s.lost} of ${s.of} details.</h1><p>${esc(s.case)}, at ${s.pace} words a minute.</p>
  ${s.timed ? `<h3>Your décalage</h3><p>In range ${s.count('in')} of ${plural(s.timed, 'time')}${s.count('close') ? `, too close ${s.count('close')}` : ''}${s.count('behind') ? `, falling behind ${s.count('behind')}` : ''}${s.count('none') ? `. ${plural(s.count('none'), 'phrase')} not timed` : ''}.${pair}</p>${lagChart(s.lag)}
    <details><summary>See each phrase</summary><ul class="log">${s.lag.map(l => `<li><b>${l.s == null ? '–' : `${l.s} s`}</b><span>${esc(l.en)}</span><i>${LAG[l.state]}</i></li>`).join('')}</ul></details><p class="count">Timed by your taps, so read it to about half a second.</p>`
  : s.felt ? `<p>It felt ${{ close: 'too close', in: 'comfortable', behind: 'like falling behind' }[s.felt]}. That’s your impression, not a measurement.</p>` : s.how === 'off' ? '' : '<p>There were no taps, so there’s no décalage for this round.</p>'}
  <h3>Next</h3><p>${why}</p>
  ${s.dropped.length ? `<h3>Court words to win back</h3>${termList(s.dropped)}<p class="after">They join your daily cards.</p>` : ''}
  <div class="foot"><p class="count">Counted from your own marks. It isn’t an exam score.</p>${S.run.i == null ? `<div class="two">${button('leave', 'Finish', 'plain')}${button('simagain', `Again at ${pace}`, 'main', pace)}</div>` : ''}</div>`;
}

function simStats(all) {
  const rounds = simRounds(all).slice(-8);
  return rounds.length ? `<h2>Simultaneous here</h2><p>Details kept each round, and how often your décalage was in range.</p><ul class="rows">${rounds.map(s => `<li><b>${short(s.day)}</b><span>${s.pace} wpm</span>${bar([[s.of - s.lost, 'a']], s.of)}<i>${s.timed ? `${s.count('in')} of ${s.timed}` : 'not timed'}</i></li>`).join('')}</ul>` : '';
}

const simTool = () => { Court.load(); return { now: { t: 'sim' }, phase: 'setup' }; }, setSim = change => { S.sim = { ...simSet(), ...change }; keep(); draw(); };
const simActs = {
  sim() { go({ run: { day: iso(), i: null, kind: 'drill', name: 'Simultaneous', sec: 0, results: [], tools: [{ t: 'sim' }], tool: 0, ...simTool() } }); },
  simhere() { go({ run: { ...S.run, ...simTool() } }); }, simload() { Court.load(); draw(); }, simstart: startSim,
  simcase: c => setSim({ case: c }), simpart: n => setSim({ part: +n }), simpace: n => setSim({ pace: +n }), simhow: how => setSim({ how }), simwords: v => setSim({ words: !!v }),
  simsaid(n, el) { if (el.classList.contains('on')) { said(+n); el.classList.remove('on'); el.innerHTML = 'Got it'; } },
  simhear: hearCue, simthere: there, simskip() { Voice.hush(); S.run.phase = 'mark'; go({}); }, simfelt(k) { S.run.felt = k; S.run.phase = 'mark'; go({}); },
  simlost(arg, el) { const [n, k] = arg.split(':').map(Number), m = S.run.missed[n] ||= [], at = m.indexOf(k); at < 0 ? m.push(k) : m.splice(at, 1); el.setAttribute('aria-pressed', at < 0); keep(); const l = (Sim.score ||= score(S.run)).lines[n]; el.closest('.said').querySelector('[data-help]').innerHTML = lineHelp(l.id, l.i, answerParts(lineOf(l.id, l.i).answer), m, 'es'); $('.foot .main').textContent = 'See how it went'; },
  simline(n, el) { const l = Sim.score.lines[n], at = inRecording(l.at); hearSelf(at + 1, at + secs(l.cut) / Sim.score.rate + 5, { begun: () => (Voice.lit = el).classList.add('speaking') }); },
  simfinish: simFinish, simagain(pace) { S.sim = { ...simSet(), pace: +pace }; simActs.sim(); },
};
