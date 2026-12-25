// Sight translation: two minutes to read a document, then four to say it aloud in the other language. Your partner stays quiet until you tap a phrase you're stuck on.
// It's one clock with one end, so nothing has to start when the reading time is over: the microphone is on from your first tap.
const SIGHT = 6 * 60, ALOUD = 4 * 60, isSight = r => r.now?.mode === 'sight', sightRuns = all => runs(all).filter(r => r.mode === 'sight'), intoOf = paper => paper.who === 'Q' ? 'Spanish' : 'English';

function openSight() { // the least read document, and the other direction from last time
  const plays = sightRuns(docs()), last = scriptOf(S.run?.now?.n || plays.at(-1)?.n), times = p => plays.filter(x => x.n === p.id).length, pull = pulling();
  const cost = p => times(p) + (p.who === last?.who) / 2 - pull(p.id), paper = shuffle(PAPERS.filter(p => p !== last)).sort((a, b) => cost(a) - cost(b))[0], tool = { t: 'script', n: paper.id, mode: 'sight', pick: 'sight' };
  Recorder.clear(); go({ run: { day: iso(), i: null, kind: 'drill', name: 'Sight translation', sec: 0, results: [], tools: [tool], tool: 0, ...openTool(tool), phase: 'meet', helped: 0 } });
}
const recording = () => Recorder.works && !S.noMic && Local.get('sight') !== 'quiet';
async function startSight() {
  const r = S.run; Awake.hold(); conceal(r); if (recording()) try { await Recorder.start(); } catch { S.noMic = true; }
  r.phase = 'read'; r.till = Date.now() + SIGHT * 1000; go({});
}
const aloudAt = r => r.aloud || r.till - ALOUD * 1000; // when interpreting starts: on time, or at your tap, and then the rest of the reading time is yours
const partOf = r => Date.now() < aloudAt(r) ? 'read' : Date.now() < r.till ? 'aloud' : 'over', leftIn = r => clock(Math.max(0, ((partOf(r) === 'read' ? aloudAt(r) : r.till) - Date.now()) / 1000));
function startAloud() { S.run.aloud = Date.now(); keep(); turnPart(); }
function turnPart() { $('[data-part]').outerHTML = sightFoot(S.run); scrollTo(0, 0); }
setInterval(() => {
  const r = S.run, foot = $('[data-part]'); if (!foot || !r || r.phase !== 'read') return;
  foot.dataset.part === partOf(r) ? $('[data-left]').textContent = leftIn(r) : partOf(r) === 'over' ? foot.outerHTML = sightFoot(r) : turnPart();
}, 200);
async function doneSight() {
  const r = S.run; if (r.phase !== 'read') return; r.phase = 'mark'; r.used = Math.round((Date.now() - r.till) / 1000 + SIGHT); r.spoke = Math.round((Date.now() - aloudAt(r)) / 1000);
  Awake.let(); $('[data-do=sightdone]').textContent = 'One moment…'; if (Recorder.live) { await Recorder.stop(); await Recorder.keepLast(r.spoke + 1); } if (S.run === r) go({});
}
function stuck(arg) { // your partner helps, and it counts as lost
  const r = S.run, [i, k] = arg.split(':').map(Number), part = answerParts(lineOf(r.now.n, i).answer).find(p => p.k === k), lost = r.missed[i] ||= [];
  if (!lost.includes(k)) { lost.push(k); r.helped++; } keep(); $('[data-stuck]').innerHTML = `<b lang="${lineOf(r.now.n, i).who === 'Q' ? 'es' : 'en'}">${esc(part.text)}</b>${part.versions.length > 1 ? `, or ${esc(part.versions[1])}` : ''}`;
}
function finishSight() {
  const r = S.run, lines = Object.fromEntries(r.lines.map(i => [i, r.missed[i] || []])), words = courtWords(r.now.n, lines); r.marks = lostCards(words);
  finishTool({ t: 'script', n: r.now.n, mode: 'sight', pick: 'sight', lines, added: 0, repeats: 0, used: r.used, spoke: r.spoke, helped: r.helped, ...words });
}

/* Screens ------------------------------------------------------------------ */

const PAPER = '<svg viewBox="0 0 120 120" aria-hidden="true"><path class="sheet" d="M30 12h44l18 18v78H30z"/><path class="fold" d="M74 12v18h18"/><path class="text" d="M40 44h42M40 56h42M40 68h30"/><path class="arc" d="M40 86h42"/><circle class="ball" cx="40" cy="86" r="5"/></svg>';
function sightView(r) {
  const paper = scriptOf(r.now.n), lang = paper.who === 'Q' ? 'en' : 'es', into = intoOf(paper);
  if (r.phase === 'meet') { const last = sightRuns(docs()).filter(x => x.n === paper.id).at(-1), s = last && scoreRun(last);
    return `<p class="count">${esc(paper.type)}, ${paper.words} words</p><h1>${esc(paper.title)}</h1>${counterScene(r)}
    <p>Read it aloud in ${into}, as if someone who only speaks ${into} were listening. You have two minutes to read it to yourself, then four to interpret it. Stuck on a phrase? Tap it and I’ll give it to you, and it counts as lost.</p>
    ${s ? `<p class="note">Last time you kept ${s.of - s.lost} of ${s.of} details in ${clock(last.used)}.</p>` : ''}
    ${Recorder.works && !S.noMic ? `<h3>Record yourself</h3>${choices('sightrec', [['on', 'Yes'], ['quiet', 'No']], recording() ? 'on' : 'quiet')}<p>${recording() ? 'You can listen back and check your delivery. The app doesn’t check your words here, so you mark what you lost. The recording stays on this phone and is gone when you finish.' : 'Your microphone stays off, and you’ll mark what you lost from memory.'}</p>` : ''}
    <div class="foot"><div class="two">${button('sight', 'Another one', 'plain')}${button('sightstart', 'Start', 'main')}</div></div>`; }
  if (r.phase === 'read') return `<p class="count">Into ${into}.</p>
    <div class="paper" lang="${lang}">${r.lines.map(i => `<p>${numbered(lineOf(paper.id, i).text).map(p => p.kind ? `<span role="button" tabindex="0" data-do="stuck" data-arg="${i}:${p.k}">${esc(p.text)}</span>` : esc(p.text)).join('')}</p>`).join('')}</div>
    ${sightFoot(r)}`;
  const lost = Object.values(r.missed).some(m => m.length);
  return `<h1>What did you lose?</h1><p>You took ${timesOf(r)}${r.used > SIGHT ? ', over the six minutes' : ''}. Tap each detail you left out or changed. Another right version counts.${r.helped ? ' The ones I gave you are marked.' : ''}</p>${recordingNote()}${listenBack(r)}
    ${r.lines.map(i => lineToMark(paper.id, i, i, r.missed)).join('')}<div class="foot">${button('sightfinish', lost ? 'See how it went' : 'I kept everything', 'main')}</div>`;
}
const PART = { read: ['Read it to yourself', 'to read'], aloud: ['Now interpret it aloud', 'left'], over: ['Time’s up. Finish your sentence.', 'left'] };
function sightFoot(r) {
  const part = partOf(r), [now, left] = PART[part], off = S.noMic || !Recorder.works ? 'Not recording. Your phone didn’t let this app use the microphone. To try again, close the app fully and open it.' : recording() ? 'Not recording, because the app was reopened.' : 'Microphone off, as you chose.';
  return `<div class="foot held" data-part="${part}"><p class="stage"><b>${now}</b><span><b data-left>${leftIn(r)}</b> ${left}</span></p>${part === 'read' ? micSign(off, 'Microphone on. Say a word and watch the bar move.') : micSign(off)}
    <p data-stuck>Tap any phrase you’re stuck on.</p>${part === 'read' ? button('sightaloud', 'Start interpreting now', 'plain') : button('sightdone', 'I finished', 'main')}</div>`;
}
const timesOf = x => clock(x.used) + (x.spoke == null ? '' : `: ${clock(x.used - x.spoke)} to read and ${clock(x.spoke)} to interpret`); // rounds from before the reading time was its own have one time
const recordingNote = () => !Recorder.url ? '<p class="note">There’s no recording of this round.</p>' : `<h3>Your recording</h3>${Recorder.sound === 0 ? '<p class="note">No sound came in, so there’s nothing to hear in it.</p>' : ''}`;
function sightEnd(x) {
  const paper = scriptOf(x.n), s = scoreRun(x);
  return `${counterLast(x)}<h1>You kept ${s.of - s.lost} of ${s.of} details.</h1><p>${esc(paper.title)}, into ${intoOf(paper)}, in ${timesOf(x)}.${x.used > SIGHT ? ' That’s over the six minutes, so let go of a phrase sooner when you’re stuck.' : ''}${x.helped ? ` I gave you ${plural(x.helped, 'phrase')}.` : ''}</p>${workOn(worstOf(x))}
  ${x.delivery ? `<h3>Your delivery</h3><p>${deliveryText(x.delivery)}</p>` : ''}${wonBack(x)}
  <div class="foot"><p class="count">Counted from your own marks. It isn’t an exam score.</p><div class="two">${button('leave', 'Finish', 'plain')}${button('sight', 'Another document', 'main')}</div></div>`;
}
const sightActs = { sight: openSight, sightstart: startSight, sightaloud: startAloud, sightdone: doneSight, sightfinish: finishSight, stuck, sightrec(v) { Local.set('sight', v); draw(); } };
