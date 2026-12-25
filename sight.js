// Sight translation: read a document aloud in the other language, against the clock. Your partner stays quiet until you tap a phrase you're stuck on.
const SIGHT = 6 * 60, isSight = r => r.now?.mode === 'sight', sightRuns = all => runs(all).filter(r => r.mode === 'sight'), intoOf = paper => paper.who === 'Q' ? 'Spanish' : 'English';

function openSight() { // the least read document, and the other direction from last time
  const plays = sightRuns(docs()), last = scriptOf(S.run?.now?.n || plays.at(-1)?.n), times = p => plays.filter(x => x.n === p.id).length, pull = pulling();
  const cost = p => times(p) + (p.who === last?.who) / 2 - pull(p.id), paper = shuffle(PAPERS.filter(p => p !== last)).sort((a, b) => cost(a) - cost(b))[0], tool = { t: 'script', n: paper.id, mode: 'sight', pick: 'sight' };
  Recorder.clear(); go({ run: { day: iso(), i: null, kind: 'drill', name: 'Sight translation', sec: 0, results: [], tools: [tool], tool: 0, ...openTool(tool), phase: 'meet', helped: 0 } });
}
const recording = () => Recorder.works && !S.noMic && Local.get('sight') !== 'quiet';
async function startSight() {
  const r = S.run; conceal(r); if (recording()) try { await Recorder.start(); } catch { S.noMic = true; say('Your phone won’t record here, so just read aloud.'); }
  r.phase = 'read'; r.till = Date.now() + SIGHT * 1000; go({});
}
async function doneSight() { const r = S.run; r.used = Math.round((Date.now() - r.till) / 1000 + SIGHT); r.till = 0; await Recorder.stop(); r.phase = 'mark'; go({}); }
function stuck(arg) { // your partner helps, and it counts as lost
  const r = S.run, [i, k] = arg.split(':').map(Number), part = answerParts(lineOf(r.now.n, i).answer).find(p => p.k === k), lost = r.missed[i] ||= [];
  if (!lost.includes(k)) { lost.push(k); r.helped++; } keep(); $('[data-stuck]').innerHTML = `<b lang="${lineOf(r.now.n, i).who === 'Q' ? 'es' : 'en'}">${esc(part.text)}</b>${part.versions.length > 1 ? `, or ${esc(part.versions[1])}` : ''}`;
}
function finishSight() {
  const r = S.run, lines = Object.fromEntries(r.lines.map(i => [i, r.missed[i] || []])), words = courtWords(r.now.n, lines); r.marks = lostCards(words);
  finishTool({ t: 'script', n: r.now.n, mode: 'sight', pick: 'sight', lines, added: 0, repeats: 0, used: r.used, helped: r.helped, ...words });
}

/* Screens ------------------------------------------------------------------ */

const PAPER = '<svg viewBox="0 0 120 120" aria-hidden="true"><path class="sheet" d="M30 12h44l18 18v78H30z"/><path class="fold" d="M74 12v18h18"/><path class="text" d="M40 44h42M40 56h42M40 68h30"/><path class="arc" d="M40 86h42"/><circle class="ball" cx="40" cy="86" r="5"/></svg>';
function sightView(r) {
  const paper = scriptOf(r.now.n), lang = paper.who === 'Q' ? 'en' : 'es', into = intoOf(paper);
  if (r.phase === 'meet') { const last = sightRuns(docs()).filter(x => x.n === paper.id).at(-1), s = last && scoreRun(last);
    return `<p class="count">${esc(paper.type)}, ${paper.words} words</p><h1>${esc(paper.title)}</h1><div class="card art">${PAPER}</div>
    <p>Read it aloud in ${into}, as if someone who only speaks ${into} were listening. You have six minutes, and looking it over first is part of them. Stuck on a phrase? Tap it and I’ll give it to you, and it counts as lost.</p>
    ${s ? `<p class="note">Last time you kept ${s.of - s.lost} of ${s.of} details in ${clock(last.used)}.</p>` : ''}
    ${Recorder.works && !S.noMic ? `<h3>Record yourself</h3>${choices('sightrec', [['on', 'Yes'], ['quiet', 'No']], recording() ? 'on' : 'quiet')}<p>${recording() ? 'You can listen back and check your delivery. The recording stays on this phone and is gone when you finish.' : 'You’ll mark what you lost from memory.'}</p>` : ''}
    <div class="foot"><div class="two">${button('sight', 'Another one', 'plain')}${button('sightstart', 'Start', 'main')}</div></div>`; }
  if (r.phase === 'read') return `<p class="count">Into ${into}${Recorder.live ? ', recording' : ''}.</p>
    <div class="paper" lang="${lang}">${r.lines.map(i => `<p>${numbered(lineOf(paper.id, i).text).map(p => p.kind ? `<span role="button" tabindex="0" data-do="stuck" data-arg="${i}:${p.k}">${esc(p.text)}</span>` : esc(p.text)).join('')}</p>`).join('')}</div>
    <div class="foot held"><p class="count"><b data-timer>${clock(remaining(r))}</b> left</p><p data-stuck>Tap any phrase you’re stuck on.</p>${button('sightdone', 'I finished', 'main')}</div>`;
  const lost = Object.values(r.missed).some(m => m.length);
  return `<h1>What did you lose?</h1><p>You took ${clock(r.used)}${r.used > SIGHT ? ', over the six minutes' : ''}. Tap each detail you left out or changed. Another right version counts.${r.helped ? ' The ones I gave you are marked.' : ''}</p>${listenBack(r)}
    ${r.lines.map(i => lineToMark(paper.id, i, i, r.missed)).join('')}<div class="foot">${button('sightfinish', lost ? 'See how it went' : 'I kept everything', 'main')}</div>`;
}
function sightEnd(x) {
  const paper = scriptOf(x.n), s = scoreRun(x), worst = lostByKind([x]).filter(k => k.lost).sort((a, b) => b.lost - a.lost)[0];
  return `<h1>You kept ${s.of - s.lost} of ${s.of} details.</h1><p>${esc(paper.title)}, into ${intoOf(paper)}, in ${clock(x.used)}.${x.used > SIGHT ? ' That’s over the six minutes, so spend less time looking it over.' : ''}${x.helped ? ` I gave you ${plural(x.helped, 'phrase')}.` : ''}${worst ? ` ${KINDS[worst.kind].name} were hardest: ${worst.lost} of ${worst.of} lost.` : ''}</p>
  ${x.delivery ? `<h3>Your delivery</h3><p>${deliveryText(x.delivery)}</p>` : ''}${wonBack(x)}
  <div class="foot"><p class="count">Counted from your own marks. It isn’t an exam score.</p><div class="two">${button('leave', 'Finish', 'plain')}${button('sight', 'Another document', 'main')}</div></div>`;
}
const sightStats = all => { const plays = sightRuns(all); return plays.length ? `<h2>Sight translation</h2><p>Details kept in each document.</p><ul class="rows">${plays.slice(-7).map(x => { const s = scoreRun(x); return `<li><b>${short(x.day)}</b><span>Into ${intoOf(scriptOf(x.n))}, ${clock(x.used)}</span>${bar([[s.of - s.lost, 'a']], s.of)}<i>${s.of - s.lost} of ${s.of}</i></li>`; }).join('')}</ul>` : ''; };
const sightActs = { sight: openSight, sightstart: startSight, sightdone: doneSight, sightfinish: finishSight, stuck, sightrec(v) { Local.set('sight', v); draw(); } };
