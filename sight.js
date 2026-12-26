// Sight translation: two minutes to read a document, then four to say it aloud in the other language. Four ways to do it: followed live, as a test, recorded, or on your own.
// It's one clock with one end. A recording runs from your first tap. Listening starts at a tap too, never by itself, because an iPhone may then hear nothing.
const SIGHT = 6 * 60, ALOUD = 4 * 60, isSight = r => r.now?.mode === 'sight', sightRuns = all => runs(all).filter(r => r.mode === 'sight'), intoOf = paper => paper.who === 'Q' ? 'Spanish' : 'English';

// Every document once before any comes back, and then the one you read longest ago. After that the other direction from last time counts, and then how many words you've missed it brings back.
const playOf = (plays, id) => plays.findLastIndex(x => x.n === id), newPapers = plays => PAPERS.filter(p => playOf(plays, p.id) < 0).length;
function openSight() {
  const all = docs(), plays = sightRuns(all), r = S.run, passed = r?.phase === 'meet' && isSight(r) ? [...r.passed || [], r.now.n] : [], last = scriptOf(passed.at(-1) || plays.at(-1)?.n), hides = hiding();
  const list = PAPERS.filter(p => !passed.includes(p.id));
  const wait = p => playOf(plays, p.id) * 1000 + (p.who === last?.who ? 100 : 0) - hides(p.id).length;
  openPaper(shuffle(list.length ? list : PAPERS).map(p => [p.id, wait(p)]).sort((a, b) => a[1] - b[1])[0][0], passed);
}
function openPaper(id, passed) { const tool = { t: 'script', n: id, mode: 'sight', pick: 'sight' }; Recorder.clear(); openGame('Sight translation', tool, { ...openTool(tool), phase: 'meet', helped: 0, passed }); }
const WAYS = {
  live: ['Follow me live', 'The document lights up as you speak, phrase by phrase. If I miss one, it gets a dotted line and you keep going. At the end you see what you kept.'],
  test: ['Test', 'Nothing lights up, and there’s no help with a phrase. You go to the end, as on the exam, and then you see what you kept.'],
  on: ['Record me', 'You can listen back and check your delivery. The app doesn’t check your words here, so you mark what you lost. The recording stays on this phone and is gone when you finish.'],
  quiet: ['Microphone off', 'You’ll mark what you lost from memory.'],
}, voiced = r => r.way === 'live' || r.way === 'test';
const waysHere = () => Object.keys(WAYS).filter(w => w === 'quiet' || (w === 'on' ? Recorder.works && !S.noMic : Listen.Api));
const wayNow = () => [Local.get('sight'), byVoice() && 'live', 'on', 'quiet'].find(w => waysHere().includes(w));
async function startSight() {
  const r = S.run; r.way = wayNow(); if (voiced(r) && !byVoice()) { r.consent = true; return draw(); }
  Awake.hold(); conceal(r); if (r.way === 'on') try { await Recorder.start(); } catch { S.noMic = true; }
  Object.assign(r, { phase: 'read', till: Date.now() + SIGHT * 1000, speech: '', place: 0 }); go({});
}
const aloudAt = r => r.aloud || r.till - ALOUD * 1000; // when interpreting starts: on time, or at your tap, and then the rest of the reading time is yours
const partOf = r => Date.now() < aloudAt(r) ? 'read' : Date.now() < r.till ? 'aloud' : 'over', leftIn = r => clock(Math.max(0, ((partOf(r) === 'read' ? aloudAt(r) : r.till) - Date.now()) / 1000));
function startAloud() { S.run.aloud = Date.now(); keep(); turnPart(); }
function turnPart() { turnFoot(); light(S.run); scrollTo(0, 0); }
const turnFoot = () => $('[data-part]').outerHTML = sightFoot(S.run), footNow = r => partOf(r) + (voiced(r) ? (Listen.live ? ' live' : '') + (r.speech ? ' spoken' : '') + (Listen.ready && hushed(r) ? ' hushed' : '') : '');
function sightBeat() {
  const r = S.run, foot = $('[data-part]'); if (!foot || !r || r.phase !== 'read' || r.leaving && Listen.live) return;
  if (foot.dataset.part === 'read' && partOf(r) !== 'read') turnPart(); else if (foot.dataset.now !== footNow(r)) turnFoot();
  $('[data-left]').textContent = leftIn(r); if (voiced(r)) $('[data-ear]').textContent = earOf(r)[1]; if (r.way === 'live' && partOf(r) !== 'read' && !$('[data-lit=now]')) light(r);
}
async function doneSight() {
  const r = S.run; if (r.phase !== 'read' || r.leaving && Listen.live) return; r.used = Math.round((Date.now() - r.till) / 1000 + SIGHT); r.spoke = Math.round((Date.now() - aloudAt(r)) / 1000);
  Awake.let(); $('[data-do=sightdone]').textContent = 'One moment…'; if (Listen.live) { r.leaving = true; return Listen.stop(); }
  r.phase = 'mark'; if (voiced(r)) return settle(r); if (Recorder.live) { await Recorder.stop(); await Recorder.keepLast(r.spoke + 1); } if (S.run === r) go({});
}

// Listening: your words so far stay in r.speech, so a stop in the middle loses nothing and another tap goes on from there.
function speakUp() {
  const r = S.run, before = r.speech, whole = text => `${before} ${text || ''}`.trim(); if (partOf(r) === 'read') { r.aloud = Date.now(); scrollTo(0, 0); }
  const ended = () => { if (S.run !== r) return; keep(); r.leaving ? (r.phase = 'mark', settle(r)) : turnFoot(); };
  Listen.start(wants(r), { limit: 2 * SIGHT * 1000, changed() { r.fresh = Date.now(); turnFoot(); }, hear(text) { r.speech = whole(text); r.fresh = Date.now(); light(r); showLive(r.speech); }, done([text]) { r.speech = whole(text); ended(); }, fail: ended }); turnFoot(); light(r);
}
const hushed = r => Listen.quiet || Date.now() - r.fresh > 8000, wordsIn = r => r.speech ? r.speech.split(' ').length : 0;
function earOf(r) { // what the sign says, and how it looks
  if (partOf(r) === 'read') return ['off', 'Microphone off while you read.'];
  if (!Listen.live) return r.speech ? ['lost', 'The microphone stopped. I kept your words so far.'] : ['off', 'Not listening yet.'];
  if (!Listen.ready) return ['off', 'Turning the microphone on…'];
  return hushed(r) ? ['quiet', 'No new words are coming in.'] : ['on', r.speech ? `Listening. ${wordsIn(r)} words so far.` : 'Go ahead, I’m listening.'];
}
// Lights up what you've said, up to your place. Your place never goes back, even when the phone changes its mind about a word.
const Doc = { of(r) { if (this.n !== r.now.n) { this.n = r.now.n; this.list = phrases(r.now.n, r.lines, wants(r)); } return this.list; } };
function light(r) {
  if (r.way !== 'live' || partOf(r) === 'read') return; const lang = wants(r), { next, heard } = follow(tokens(r.speech, lang), Doc.of(r), lang), moved = next > r.place; r.place = Math.max(r.place, next);
  document.querySelectorAll('[data-at]').forEach(el => { const d = +el.dataset.at, phrase = el.matches('span'); el.dataset.lit = d > r.place ? '' : d === r.place ? phrase ? 'now' : '' : phrase && !(d in heard) ? 'passed' : 'said'; });
  const now = $('[data-lit=now]'), box = now?.getBoundingClientRect(); if (moved && box && (box.top < 60 || box.bottom > $('[data-part]').getBoundingClientRect().top - 60)) now.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
// The end: what it can't vouch for is a question to you, never a loss, because a phone mishears.
function hearOut(r) { r.heard = r.speech ? sentences(r.speech, r.now.n, r.lines, wants(r)) : null; r.checks = r.heard && unheard(r.heard).filter(c => c.fact || !r.missed[c.row]?.includes(c.k)); r.heard?.forEach(h => sayLine(r, h.n, h.i, h.kept)); }
function settle(r) { r.leaving = false; hearOut(r); go({}); }
function sightSoFar(r) { // closed early: up to the last sentence it heard you in
  if (!['read', 'mark'].includes(r.phase)) return []; if (r.phase === 'read') { if (!r.speech && !r.helped) return []; hearOut(r); const last = Math.max(-1, ...(r.heard || []).filter(h => h.own).map(h => r.lines.indexOf(h.i))), got = r.lines.slice(0, last + 1); if (r.checks) r.checks = r.checks.filter(c => got.includes(c.i)); return sightRun(r, got); }
  return sightRun(r, r.lines);
}
const sightRun = (r, lines) => (own => Object.keys(own.lines).length ? [{ t: 'script', n: r.now.n, mode: 'sight', pick: 'sight', ...own, way: r.way }] : [])(linesHeard(r, lines.map(i => ({ i, row: i }))));
const openIn = r => (r.checks || []).filter(c => c.fact ? c.said == null : !c.said && !r.missed[c.row]?.includes(c.k));
function closeOpen(r) { openIn(r).forEach(c => { if (c.fact) c.said = false; else (r.missed[c.row] ||= []).push(c.k); }); (r.checks || []).forEach(c => { if (c.fact && !c.said) ((r.wrong ||= {})[c.row] ||= []).push(c.fact); }); }
const sightNext = r => { const n = openIn(r).length; return n ? n === r.checks.filter(c => !c.close).length ? n > 1 ? `Count all ${n} as missed` : 'Count it as missed' : `Count the other ${n > 1 ? n + ' ' : ''}as missed` : r.checks || Object.values(r.missed).some(m => m.length) ? 'See how it went' : 'I kept everything'; };
function call(arg) { const r = S.run, [at, said] = arg.split(':').map(Number), c = r.checks[at], lost = r.missed[c.row] ||= []; c.said = !!said; if (c.fact) { keep(); return draw(); } if (lost.includes(c.k)) lost.splice(lost.indexOf(c.k), 1); if (!said) lost.push(c.k); keep(); draw(); }

function stuck(arg) { // your partner helps, and it counts as lost
  const r = S.run, [i, k] = arg.split(':').map(Number), part = answerParts(lineOf(r.now.n, i).answer).find(p => p.k === k), lost = r.missed[i] ||= [];
  if (!lost.includes(k)) { lost.push(k); r.helped++; } keep(); $('[data-stuck]').innerHTML = `<b lang="${lineOf(r.now.n, i).who === 'Q' ? 'es' : 'en'}">${esc(part.text)}</b>${part.versions.length > 1 ? `, or ${esc(part.versions[1])}` : ''}`;
}
function finishSight() {
  const r = S.run; closeOpen(r);
  const lines = Object.fromEntries(r.lines.map(i => [i, r.missed[i] || []])), words = courtWords(r.now.n, lines); r.marks = lostCards(words);
  finishTool({ t: 'script', n: r.now.n, mode: 'sight', pick: 'sight', lines, added: 0, repeats: 0, used: r.used, spoke: r.spoke, helped: r.helped, way: r.way, ...words }); const paper = scriptOf(r.now.n), aloud = paper.who === 'Q'; lastWord(paper.story ? listenerOf(paper) : aloud ? 'Doña Chela' : 'Ms. Hart', mostly(scoreRun({ n: r.now.n, lines })), aloud ? 'es' : 'en');
}

/* Screens ------------------------------------------------------------------ */

const PAPER = '<svg viewBox="0 0 120 120" aria-hidden="true"><path class="sheet" d="M30 12h44l18 18v78H30z"/><path class="fold" d="M74 12v18h18"/><path class="text" d="M40 44h42M40 56h42M40 68h30"/><path class="arc" d="M40 86h42"/><circle class="ball" cx="40" cy="86" r="5"/></svg>';
function sightView(r) {
  const paper = scriptOf(r.now.n), lang = paper.who === 'Q' ? 'en' : 'es', into = intoOf(paper);
  if (r.phase === 'meet') { const last = sightRuns(docs()).filter(x => x.n === paper.id).at(-1), s = last && scoreRun(last), way = wayNow();
    return `<p class="count">${esc(paper.type)}, ${paper.words} words</p><h1>${esc(paper.title)}</h1>${counterScene(r)}${paper.story ? whyRead(paper) : ''}
    <p>Read it aloud in ${into}, as if someone who only speaks ${into} were listening. You have two minutes to read it to yourself, then four to interpret it.${way === 'test' ? '' : ' Stuck on a phrase? Tap it and I’ll give it to you, and it counts as lost.'}</p>
    ${s ? `<p class="note">Last time you kept ${s.of - s.lost} of ${s.of} details in ${clock(last.used)}.</p>` : ''}
    <h3>How to do it</h3>${choices('sightrec', waysHere().map(w => [w, WAYS[w][0]]), way)}<p>${WAYS[way][1]}${voiced({ way }) ? ' Your phone turns your voice into text, so this one isn’t recorded.' : ''}${voiced({ way }) && byKeys() ? ' The app does the listening here, because your keyboard would cover the document.' : ''}</p>
    ${r.consent ? voiceAnswer(r) : `<div class="foot">${paper.story ? button('sightstart', 'Start', 'main') : `<div class="two">${button('sight', 'Another one', 'plain')}${button('sightstart', 'Start', 'main')}</div>`}</div>`}`; }
  if (r.phase === 'read') return `<p class="count">Into ${into}.</p>
    <div class="paper" lang="${lang}">${paperLines(r)}</div>
    ${sightFoot(r)}`;
  if (r.checks) return checkView(r, { rows: r.lines.map(i => ({ n: paper.id, i, row: i })), lang: wants(r), lead: `You took ${timesOf(r)}${r.used > SIGHT ? ', over the six minutes' : ''}.`, finish: 'sightfinish' });
  return `<h1>What did you lose?</h1><p>You took ${timesOf(r)}${r.used > SIGHT ? ', over the six minutes' : ''}. Tap each detail you left out or changed. Another right version counts.${r.helped ? ' The ones I gave you are marked.' : ''}</p>${voiced(r) ? '<p class="note">I didn’t hear any words, so mark this one from memory.</p>' : recordingNote()}${listenBack(r)}
    ${r.lines.map(i => lineToMark(paper.id, i, i, r.missed)).join('')}<div class="foot">${button('sightfinish', sightNext(r), 'main')}</div>`;
}
const paperLines = r => { let at = -1; return r.lines.map(i => `<p>${numbered(lineOf(r.now.n, i).text).map(p => p.kind ? `<span data-at="${++at}" ${r.way === 'test' ? '' : `role="button" tabindex="0" data-do="stuck" data-arg="${i}:${p.k}"`}>${esc(p.text)}</span>` : `<i data-at="${at + 1}">${esc(p.text)}</i>`).join('')}</p>`).join(''); };
// What your phone heard against what you had to say, for a paper read aloud or a speech. rows: the sentences you did.
function checkView(r, { rows, lang, lead, finish }) {
  const of = rows.reduce((sum, { n, i }) => sum + details(n, i).length, 0) + r.checks.filter(c => c.fact).length, lost = c => c.fact ? c.said === false : r.missed[c.row]?.includes(c.k), helped = r.helped || 0, doubts = r.checks.filter(c => !c.close).length;
  const partOfLine = (n, i, k) => answerParts(lineOf(n, i).answer).find(p => p.k === k), read = {}, beside = (words, n, i, k) => (read[words + n + i] ||= exact(words || '', answerParts(lineOf(n, i).answer), lang))[k];
  const ask = (c, at) => `${c.close && !lost(c) ? '' : `<button class="small" data-do="sightcall" data-arg="${at}:1" aria-pressed="${!!c.said}">I said it right</button>`}<button class="small" data-do="sightcall" data-arg="${at}:0" aria-pressed="${!!lost(c)}">I missed it</button>`, stateNow = c => lost(c) ? 'lost' : c.said ? 'heard' : 'unsure';
  const row = (c, at) => { if (c.fact) return wrongRow(c.fact, lang, stateNow(c), ask(c, at)); const x = beside(c.words ?? (c.mine || c.all), c.n, c.i, c.k), all = details(c.n, c.i), own = all[c.k], open = !c.said && !lost(c), heardAs = open && likely(c.words, answerParts(lineOf(c.n, c.i).answer), lang, r.heard?.find(h => h.row === c.row)?.marks || {}, all.map(d => d.term)).find(m => m.k === c.k);
    return detailRow({ p: partOfLine(c.n, c.i, c.k), x, state: stateNow(c), from: own.text, key: own.term, lang, why: c.close ? countedFor(c.close, lang) : heardAs ? didYouSay(heardAs, lang) : !x.mine ? 'I didn’t hear this one.' : open ? maybePhone(x, lang) : '',
      ask: ask(c, at) }); };
  const closer = (r.heard || []).flatMap(({ n, i, said, marks }) => Object.keys(marks).filter(k => marks[k] === 'heard').map(k => { const p = partOfLine(n, i, +k), from = details(n, i)[k].text, x = beside(said, n, i, k); return x.mine && loses(p, from, x.mine, lang) ? rightRow(p, x, from, lang) : ''; })).join('');
  return `<h1>I heard ${of - doubts - helped} of ${of}.</h1><p>${lead}${helped ? ` I gave you ${plural(helped, 'phrase')}.` : ''}${doubts ? ` ${doubts > 1 ? 'These' : 'This one'} I’m not sure about, because a phone mishears and there are other right ways to say it. You decide.` : ''}</p>
    <ul class="compare">${r.checks.map((c, at) => [c.close, row(c, at)]).sort((a, b) => !!a[0] - !!b[0]).map(x => x[1]).join('')}${closer && `<li class="kept">${sign('heard')}${closer}</li>`}</ul>
    <details><summary>See every sentence</summary><p>Tap any phrase you lost that I counted as right.</p>${rows.map(({ n, i, row }) => lineToMark(n, i, row, r.missed)).join('')}</details><details><summary>All the words I heard</summary><p lang="${lang}">${esc(r.speech)}</p></details>
    <div class="foot">${button(finish, sightNext(r), 'main')}</div>`;
}
const PART = { read: ['Read it to yourself', 'to read'], aloud: ['Now interpret it aloud', 'left'], over: ['Time’s up. Finish your sentence.', 'left'] };
function sightFoot(r) {
  const part = partOf(r), [now, left] = PART[part], off = S.noMic || !Recorder.works ? 'Not recording. Your phone didn’t let this app use the microphone. To try again, close the app fully and open it.' : r.way === 'on' || !r.way && Local.get('sight') !== 'quiet' ? 'Not recording, because the app was reopened.' : 'Microphone off, as you chose.';
  const ear = voiced(r) && earOf(r), sign = ear ? `<div class="mic" data-state="${ear[0]}"><p data-ear>${ear[1]}</p></div>${part === 'read' ? '' : liveBox(wants(r), r.speech)}` : part === 'read' ? micSign(off, 'Microphone on. Say a word and watch the bar move.') : micSign(off), finish = kind => button('sightdone', 'I finished', kind);
  const go = !ear ? part === 'read' ? button('sightaloud', 'Start interpreting now', 'plain') : finish('main') : part === 'read' ? button('sightspeak', 'Start interpreting now', 'plain') : Listen.live ? `${finish('main')}${ear[0] === 'quiet' ? button('sightspeak', 'Start the microphone again', 'quiet') : ''}` : r.speech || part === 'over' ? `<div class="two">${finish('plain')}${button('sightspeak', 'Go on speaking', 'main')}</div>` : button('sightspeak', 'Tap and start speaking', 'main');
  return `<div class="foot held" data-part="${part}" data-now="${footNow(r)}"><p class="stage"><b>${now}</b><span><b data-left>${leftIn(r)}</b> ${left}</span></p>${sign}${r.way === 'test' ? '' : '<p data-stuck>Tap any phrase you’re stuck on.</p>'}${go}</div>`;
}
const timesOf = x => clock(x.used) + (x.spoke == null ? '' : `: ${clock(x.used - x.spoke)} to read and ${clock(x.spoke)} to interpret`); // rounds from before the reading time was its own have one time
const recordingNote = () => !Recorder.url ? '<p class="note">There’s no recording of this round.</p>' : `<h3>Your recording</h3>${Recorder.sound === 0 ? '<p class="note">No sound came in, so there’s nothing to hear in it.</p>' : ''}`;
function sightEnd(x) {
  const paper = scriptOf(x.n), s = scoreRun(x);
  return `${counterLast(x)}${says(S.run, 80)}${keptOf(s, S.run.checks)}<p>${esc(paper.title)}, into ${intoOf(paper)}, in ${timesOf(x)}.${x.used > SIGHT ? ' That’s over the six minutes, so let go of a phrase sooner when you’re stuck.' : ''}${x.helped ? ` I gave you ${plural(x.helped, 'phrase')}.` : ''}</p>${workOn(worstOf(x))}
  ${x.delivery ? `<h3>Your delivery</h3><p>${deliveryText(x.delivery)}</p>` : ''}${paper.story ? whatTheyHeard(x) : ''}${wonBack(x)}${paper.note ? `<h3>Worth knowing</h3><p>${esc(paper.note)}</p>` : ''}
  ${endFoot(paper.story ? afterTalk(x.n) : button('sight', 'Another document', 'main'))}`;
}
const sightActs = { sight: openSight, sightstart: startSight, sightaloud: startAloud, sightspeak: speakUp, sightcall: call, sightdone: doneSight, sightfinish: finishSight, stuck, sightrec(v) { Local.set('sight', v); S.run.consent = false; draw(); } };
