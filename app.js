const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const local = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d); };
const pretty = (day, o = { weekday: 'long', month: 'long', day: 'numeric' }) => local(day).toLocaleDateString('en-US', o);
const short = day => pretty(day, { month: 'short', day: 'numeric' });
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const lower = s => s[0].toLowerCase() + s.slice(1);
const shuffle = a => a.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

const VERSION = document.documentElement.dataset.version || 'test';
const HOME = document.documentElement.hasAttribute('data-home'); // true at its own address, where entries stay on the phone
const START = PLAN.days.find(d => !d.small).date, LAST = PLAN.days.at(-1).date; // the full plan, after the small warm-up days
const dayOf = date => PLAN.days.find(d => d.date === date);
const today = () => dayOf(iso()) || PLAN.days.at(iso() < START ? 0 : -1);

const S = Object.assign({ tab: 'today', date: null, run: null, form: {}, opened: iso() }, Local.get('screen'));
if (S.opened !== iso()) { S.date = null; S.opened = iso(); }
// Versions 58 and 59 tried to follow your words live in Simultaneous, and the phone heard next to nothing. Those rounds stay saved and their minutes count, but their marks don't.
// "since" is when you started your stats over: rounds from before it stay saved too, and only their scores are left out.
const docs = () => {
  const since = Local.get('since') || 0, scoreless = d => d.results?.some(x => x.how === 'follow') ? { ...d, results: undefined, cards: {} } : (d.results || d.early || d.log) && !(d.at > since) && since ? { ...d, results: undefined, early: undefined, log: undefined } : d;
  return Object.fromEntries(Object.entries(Store.all()).map(([id, d]) => [id, scoreless(d)]));
};
const keep = () => Local.set('screen', S);
const go = change => { Object.assign(S, change); keep(); draw(); scrollTo(0, 0); };
const button = (act, label, cls = '', arg = '') => `<button class="${cls}" data-do="${act}" data-arg="${esc(arg)}">${label}</button>`;
const link = key => key ? `<a class="out" data-away href="${PLAN.links[key][1]}" target="_blank" rel="noopener noreferrer">Open ${esc(PLAN.links[key][0].replace(/^Courts/, 'the courts'))}</a>` : '';

/* Today ------------------------------------------------------------------ */

const LABEL = { Procedure: 'Court procedure', Drill: 'Interpreting', 'Timed drill': 'Timed interpreting' };
const stepName = s => LABEL[s.name] || s.name;

// The seven days around the one on screen, so you can see the week and hop between days.
function weekStrip(all, day) {
  const i = PLAN.days.indexOf(day), from = Math.max(0, Math.min(i - (local(day.date).getDay() + 6) % 7, PLAN.days.length - 7));
  return `<div class="week">${PLAN.days.slice(from, from + 7).map(d => { const st = dayState(all, d); return `<button class="${st} ${d === day ? 'now' : ''}" data-do="day" data-arg="${d.date}" aria-label="${pretty(d.date)}${st ? ', ' + { full: 'done', course: 'terms done', part: 'started' }[st] : ''}"><small>${pretty(d.date, { weekday: 'short' }).slice(0, 2)}</small>${st === 'full' || st === 'course' ? '✓' : local(d.date).getDate()}</button>`; }).join('')}</div>`;
}

function todayView() {
  const day = S.date ? dayOf(S.date) : today(), all = docs(), done = doneSteps(all, day), state = dayState(all, day);
  const next = done.findIndex(d => !d), left = Math.ceil((local(LAST) - local(iso())) / 864e5);
  const enough = state === 'full' || state === 'course', focus = classFocus(all), game = S.date ? null : matchedGame(all, day), play = game && !playedToday(all, game.act);
  const stepRow = i => { const s = day.steps[i]; return `
      <li class="${done[i] ? 'done' : ''}">
        <button data-do="start" data-arg="${i}"><b>${esc(stepName(s))}</b><i>${done[i] ? 'Done' : s.min ? s.min + ' min' : ''}</i>
        <span>${esc(s.kind === 'procedure' ? 'Read it, then explain it aloud in Spanish and in English.' : s.text)}</span></button>
      </li>`; };
  return `
  <header class="pad">
    <p class="date">${pretty(day.date)}${day.date === iso() && left > 0 ? `<span>${plural(left, 'day')} to go</span>` : ''}</p>
    ${weekStrip(all, day)}
    <h1>${esc(dayTitle(day))}</h1>
    ${day.small && !enough ? `<p>A small dose, about ${day.steps.reduce((n, s) => n + s.min, 0)} minutes. The full plan starts ${pretty(START)}.</p>`
      : day.course && !enough ? `<p>Terms, then your class, then one game that goes with it. On a hard day, the terms are enough.</p>`
      : enough ? `<p>${wrapUp(all, day)}</p>` : ''}
    ${play && enough ? button(game.act, `Play ${GAMES[game.act]}, 10 min`, 'main') : next >= 0 && !(day.course && enough) && day.steps.some(s => s.min) ? button('start', `${next ? 'Continue' : 'Start'}: ${lower(stepName(day.steps[next]))}, ${day.steps[next].min} min`, 'main', next) : ''}
    ${S.date ? button('today', 'Back to today', 'quiet') : ''}
  </header>
  <section>
    ${S.date ? '' : classTip(all, day) || (focus ? `<p class="note">From your class: you wanted more practice with ${esc(lower(focus))}.</p>` : '')}
    ${day.course ? classDayView(all, day, stepRow) : `<ol class="steps">${day.steps.map((_, i) => stepRow(i)).join('')}</ol>
    ${classDoc(all) && !finished(all) ? hoursRow(all) : ''}
    ${game ? `<p class="note"><b>${game.head}: ${GAMES[game.act]}.</b> ${play ? game.line : 'Done for today.'}</p>` : ''}`}
    ${isSunday() && !S.date ? reportRow(all) : ''}
    ${button('ladderlog', 'Log a LadderStar round', 'plain')}
    <p>${button('days', 'See every day', 'quiet')}</p>
  </section>`;
}

const dayTitle = day => day.course ? day.title.split(',')[0] : day.title; // on a class day the terms are the lesson
function wrapUp(all, day) {
  const done = doneSteps(all, day).filter(Boolean), cards = done.flatMap(d => Object.values(d.cards || {})), missed = cards.filter(x => !x).length;
  const next = PLAN.days[PLAN.days.indexOf(day) + 1];
  return [`${day.course ? 'Terms done' : 'Done for the day'}, ${plural(Math.round(done.reduce((n, d) => n + d.min, 0)), 'minute')}.`,
    cards.length ? missed ? `${plural(missed, 'missed term')} will come back in the next few days.` : 'You got every term right.' : '',
    next && !S.date ? `Tomorrow: ${esc(lower(dayTitle(next)))}.` : ''].filter(Boolean).join(' ');
}

function daysView() {
  const all = docs(), weeks = [];
  for (const d of PLAN.days) { if (weeks.at(-1)?.[0].week !== d.week) weeks.push([]); weeks.at(-1).push(d); }
  return `<header class="pad"><h1>Every day to the exam</h1><p>Missed a day? Skip it and do today’s, so nothing piles up.</p>${button('today', 'Back to today', 'quiet')}</header>
  <section>${weeks.map(w => `<h2>${esc(w[0].week)}</h2><ul class="days">${w.map(d => {
    const st = dayState(all, d);
    return `<li><button class="day ${d.date === iso() ? 'now' : ''}" data-do="day" data-arg="${d.date}"><b>${pretty(d.date, { weekday: 'short', month: 'short', day: 'numeric' })}</b><span>${esc(d.title)}</span><i>${{ full: 'Done', course: 'Terms done', part: 'Started' }[st] || ''}</i></button></li>`;
  }).join('')}</ul>`).join('')}</section>`;
}

/* A step in progress ------------------------------------------------------ */

function start(i) {
  const day = S.date ? dayOf(S.date) : today(), step = day.steps[i];
  const run = { day: day.date, i, sec: 0, results: [], kind: step.kind, phase: '' };
  if (step.kind === 'terms') Object.assign(run, { phase: 'learn', set: step.cards.sets[0] || null, ...deck(step.cards) });
  if (step.kind === 'procedure') run.phase = 'read';
  if (step.kind === 'drill') Object.assign(run, { tools: step.tools, tool: 0 }, openTool(step.tools[0]));
  if (run.kind === 'terms' && !run.set) run.phase = 'ask';
  go({ run });
}

function deck({ sets, review = [], flagged }) {
  const all = docs(), h = termHistory(all), terms = allTerms(all), state = t => termState(h[t.key]);
  const inSets = list => terms.filter(t => list.includes(t.set)), order = { missed: 0, learning: 1, new: 2, solid: 3 };
  const fresh = inSets(sets), known = new Set(), once = t => !known.has(t.key) && known.add(t.key);
  let rest = shuffle(inSets(review)).sort((a, b) => order[state(a)] - order[state(b)]);
  const missed = shuffle(terms.filter(t => state(t) === 'missed')), mine = shuffle(terms.filter(t => t.set === 'class' && state(t) !== 'solid'));
  if (flagged && !review.length && !missed.length) rest = shuffle(terms.filter(t => t.set !== 'class')).slice(0, 12);
  const list = [...fresh, ...(flagged ? missed : missed.slice(0, 6)), ...mine.slice(0, 4), ...rest].filter(once).slice(0, fresh.length + 30);
  return { cards: list.map((t, i) => ({ ...t, flip: i % 2 })), at: 0, marks: {} };
}

// A round of its own, outside the day's steps.
const openGame = (name, tool, more) => { go({ run: { day: iso(), i: null, kind: 'drill', name, sec: 0, results: [], tools: [tool], tool: 0, ...more } }); loadTalk(S.run); };

function openTool(tool) {
  if (tool.t === 'sim') return simTool();
  if (tool.t === 'weakest') {
    const part = weakest(docs(), tool.mock), n = tool.mock === 1 ? 5 : 6;
    if (!part) return { phase: 'ask' };
    tool = part === 'cons' ? { t: 'script', n, mode: 'interpret', pick: 'all' } : part === 'sim' ? { t: 'ladder', skill: 'sim' } : { t: 'tally', skill: part, link: 'en', title: PARTS[part] + ', your weakest part in mock exam ' + tool.mock };
    return { now: tool, ...openTool(tool) };
  }
  if (tool.t === 'script') return { now: tool, phase: tool.mode === 'score' ? 'mark' : 'hear', lines: pickLines(docs(), tool.n, tool.pick), at: 0, missed: {}, added: 0, repeats: 0 };
  if (tool.t === 'ladder') return { now: tool, phase: 'do', skill: tool.skill, left: 0, added: 0, changed: 0, speed: S.lastSpeed || 'Regular', mins: null };
  if (tool.t === 'tally') return { now: tool, phase: 'do', left: 0, added: 0, changed: 0 };
  if (tool.t === 'timer') return { now: tool, phase: 'do', till: 0, rest: tool.min * 60 };
  return { now: tool, phase: 'do' };
}

function finishTool(result) {
  const r = S.run; Voice.hush(); Recorder.clear();
  if (result) r.results.push({ ...result, ...r.delivery && { delivery: r.delivery }, ...result.t === 'script' && wrongIn(r, result.lines) });
  delete r.delivery; delete r.wrong;
  if (r.tool + 1 < r.tools.length) return go({ run: { ...r, tool: r.tool + 1, ...openTool(r.tools[r.tool + 1]) } });
  finishStep();
}

function finishStep(extra = {}) {
  const r = S.run, at = Date.now(), min = Math.round((r.sec + (r.away || 0)) / 6) / 10, clean = o => JSON.parse(JSON.stringify(o));
  const doc = clean({ type: r.i == null ? 'extra' : 'step', day: r.day, i: r.i ?? undefined, kind: r.kind, min, at, cards: r.marks, results: r.results.length ? r.results : undefined, log: r.log, ...extra });
  Store.save(r.i == null ? 'extra-' + at : stepId(r.day, r.i), doc);
  go({ run: { ...r, phase: 'end', ...extra } });
}

function runView() {
  const r = S.run; if (r.kind === 'exam') return examView(r);
  const day = dayOf(r.day), step = r.i == null ? { name: r.name || { terms: 'Missed terms', lawyer: 'Runaway lawyer' }[r.kind] || 'LadderStar', min: 0 } : day.steps[r.i];
  const body = r.phase === 'end' && r.kind !== 'lawyer' ? endView(r, day) : { lawyer: lawyerView, terms: termsView, procedure: procedureView, drill: drillView, read: readView }[r.kind](r, step);
  return `<div class="pad run"><p class="date">${button('leave', 'Close', 'quiet')}<span>${esc(stepName(step))}, <span data-clock>${clock(r.sec)}</span>${step.min ? ` of ${step.min} min` : ''}</span></p>${body}</div>`;
}
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function termsView(r) {
  if (r.phase === 'learn') {
    const set = PLAN.sets[r.set - 1];
    return `<h1>${esc(set.title[0].toUpperCase() + set.title.slice(1))}</h1><p>Say each one aloud in both languages, in a full sentence.</p><p data-sound>${nosound()}</p>
    <ul class="six">${set.terms.map(([en, es]) => `<li><b>${esc(en)}</b><span lang="es">${esc(es)}</span>${button('say', 'Hear it', 'small', es)}</li>`).join('')}</ul>
    ${button('quiz', `Quiz me on ${plural(r.cards.length, 'card')}`, 'main')}`;
  }
  if (r.phase === 'help') { const c = r.cards[r.at]; return `<p class="count">Card ${r.at + 1} of ${r.cards.length}</p><h1 class="pair">${esc(c.en)}<span lang="es">${esc(c.es)}</span></h1>${button('say', 'Hear the Spanish', 'small', c.es)}${wordHelp(c.key, c.flip ? 'en' : 'es', r.said)}
    <div class="foot">${button('nextcard', r.at + 1 === r.cards.length ? 'Finish' : 'Next card', 'main')}</div>`; }
  const c = r.cards[r.at], front = c.flip ? c.es : c.en, back = c.flip ? c.en : c.es, [f, b] = c.flip ? ['es', 'en'] : ['en', 'es'], wrong = mixUp(c.key, r.said, b);
  return `<p class="count">Card ${r.at + 1} of ${r.cards.length}${c.again ? ', once more' : c.set === 'class' ? ', from your class' : ''}</p>
  <div class="card"><p class="big" lang="${f}">${esc(front)}</p>${r.phase === 'show' ? `<p class="big back" lang="${b}">${esc(back)}</p>${button('say', 'Hear the Spanish', 'small', c.es)}` : ''}</div>
  <div class="foot">${r.phase === 'show' ? `${r.said ? cardVerdict(r.match) : ''}<p>${r.said ? `I heard “${saidWords(r)}”.` : 'Did you have it?'}${wrong ? ` ${quoted(wrong[0].split(',')[0], b)}: ${esc(wrong[1])}.` : r.said && r.match && r.match !== 'maybe' ? '' : ' Another right version counts too, so you decide.'}</p>${nuance(c.key)}${r.said ? cardMore(c, b) : ''}<div class="two">${button('card', 'Missed it', r.said && !r.match ? 'main' : 'plain', 0)}${button('card', 'Got it', r.said && (!r.match || r.match === 'maybe') ? 'plain' : 'main', 1)}</div>`
    : `<p>Say it aloud in ${c.flip ? 'English' : 'Spanish'}, then check.</p>${voiceAnswer(r)}${hearing(r) ? '' : button('phase', 'Show the answer', byVoice() ? 'plain' : 'main', 'show')}`}</div>`;
}

const nosound = () => ({ ready: 'No sound? Turn the volume up. Silent mode is fine.', loading: 'Still downloading the recordings. Until then, silent mode mutes the voice.', failed: 'The recordings didn’t download, so silent mode mutes the voice. Open the app again with a good signal.' })[Voice.recorded ? Voice.state : ''] || 'No sound? Turn off silent mode and turn the volume up.';
// How you answer: 'keys' with your keyboard's own microphone, 'app' when the app listens, 'on' for a yes from before there was a choice, so the next answer asks once. Where the app can't listen in a game, every yes means your keyboard.
// Off until you say yes, because the phone may send the sound to Apple to turn it into text.
const byVoice = () => { const how = Local.get('listen'); return how && (S.run?.typed || !Listen.inGames) ? 'keys' : how; }, listening = () => byVoice() === 'app', byKeys = () => byVoice() === 'keys';
// The phone does the listening here, so the app never touches the microphone. Your tap on the box opens the keyboard, and Return sends the answer.
const keyBox = (lang, act) => `<div class="form said"><label for="said">Tap the box, then the microphone on your ${lang === 'es' ? 'Spanish' : 'English'} keyboard.</label><textarea id="said" rows="3" lang="${lang}" enterkeyhint="send" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Your words show here">${esc(S.form.said)}</textarea>${button(act, 'Check my answer', 'main')}</div>`;
const toKeys = cls => button('keysnow', 'Use my keyboard this time', cls);
function voiceAnswer(r) {
  if (r.consent && !isSight(r) && !Listen.inGames) return `<div class="note"><p><b>Answer with your keyboard’s microphone?</b> Your words show up in a box as you speak, and you can fix any before you check. It works with your phone on silent too.</p><p>Your phone may send the sound to Apple to turn it into text. This app keeps your marks and the words, never the sound.</p><div class="two">${button('listen', 'Use my keyboard', 'main', 'keys')}${button('listen', 'Not now', 'plain')}</div></div>`;
  if (r.consent && !isSight(r)) return `<div class="note"><p><b>How do you want to answer?</b> With your keyboard’s microphone, your phone does the listening, on silent too. If the app listens, your words show up big as you speak. But an iPhone can stop hearing you after an answer or two, and then one tap brings your keyboard back for that answer.</p><p>Either way your phone may send the sound to Apple to turn it into text. This app keeps your marks and the words, never the sound.</p>${button('listen', 'Show my words as I speak', 'main', 'app')}<div class="two">${button('listen', 'Use my keyboard', 'plain', 'keys')}${button('listen', 'Not now', 'plain')}</div></div>`;
  if (r.consent) return `<div class="note"><p>Your phone turns what you say into text, and an iPhone may send the sound to Apple to do that. This app keeps your marks and the words you fix, never the sound.</p><div class="two">${button('listen', 'Turn it on', 'main', 'on')}${button('listen', 'Not now', 'plain')}</div></div>`;
  if (r.check) { const sure = confirmRisky(r); return `<div class="note"><p>I heard this. Tap a word I got wrong.</p><p class="heard" lang="${wants(r)}">${saidWords(r)}</p>${r.fixing == null ? `${sure.ask}<div class="two">${button('again', 'Say it again', 'plain')}${button('marks', sure.yes, 'main')}</div>` : ''}</div>`; }
  if (byKeys()) return `${keyBox(wants(r), 'typed')}${Listen.inGames && !r.typed ? button('livewords', 'Show my words as I speak', 'quiet') : ''}`;
  return `<div class="speak">${button('answer', !Listen.live ? r.silent ? 'Try again' : 'Answer by voice' : Listen.ready ? 'Done speaking' : 'Wait for the microphone', Listen.live ? 'live' : byVoice() && !r.silent ? 'main' : 'plain')}<p data-heard role="status">${Listen.live ? listeningNow(r) : r.silent || ''}</p>${Listen.live && Listen.ready ? liveBox(wants(r)) : ''}${r.silent && !Listen.live ? toKeys('main') : ''}</div>`;
}
const listeningNow = r => Listen.quiet ? `${Listen.ready ? 'Take your time. Already speaking and no words here?' : 'The microphone is slow to turn on.'} ${button('relisten', 'Start the microphone again', 'small')}${toKeys('small')}`
  : !Listen.ready ? 'Turning it on…'
  : `Go ahead, I’m listening. ${hasTrust(r) ? 'A short pause is fine.' : 'Take your time, pauses are fine.'}`;
const hearing = r => Listen.live || r.check; // your answer isn't settled yet
const wants = r => r.kind === 'terms' ? (r.cards[r.at].flip ? 'en' : 'es') : target(r, r.now).lang;

// The phone's words come up first, before you see the right answer, so you can fix the ones it changed.
function heardAnswer(guesses) {
  const r = S.run; Object.assign(r, { said: guesses[0], raw: guesses[0], guesses, check: true, fixing: null, consent: false }); delete S.form.said;
  say(''); draw(); keep();
}
function markAnswer() {
  const r = S.run, again = !r.check; r.check = false; r.fixing = null; r.fixes = Misheard.add(r.raw, r.said, Listen.tongue(wants(r)), again ? r.fixes : 0);
  const kept = { said: r.said, raw: r.raw, ear: Listen.tongue(wants(r)), how: Listen.how };
  if (r.kind === 'terms') { const c = r.cards[r.at]; r.match = cardMatchAll(c, r.guesses, wants(r)); r.phase = 'show'; Answers.add({ ...kept, card: `${c.en} / ${c.es}`, match: r.match === false ? 'no match' : r.match === true ? 'match' : r.match }); return go({}); }
  const i = r.lines[r.at], t = target(r, r.now), { marks, extra, spot, swaps } = judgeAll(r.guesses, t.parts, t.lang, details(r.now.n, i).map(d => d.term), !again || r.sure), close = countClose(r.said, r.now.n, i, t.lang, marks), before = again && r.marked || {}, missed = new Set(again ? r.missed[i] : []);
  for (const k in marks) if (marks[k] !== before[k]) marks[k] === 'lost' ? missed.add(+k) : missed.delete(+k); // a fix changes only the marks it touches, not the ones you set
  Object.assign(r, { marked: marks, spot, swaps, close, sure: true, unsure: Object.keys(marks).filter(k => marks[k] === 'unsure').map(Number), extra, phase: 'mark' }); r.missed[i] = [...missed]; (r.wrong ||= {})[i] = wrongFacts(r.said, lineOf(r.now.n, i), t.lang); sayLine(r, r.now.n, i, r.said); if (again && Answers.last()) Answers.list.pop(); Answers.add({ ...kept, n: r.now.n, i, marks: { ...marks } });
  again ? (draw(), keep()) : go({});
}
function answer() {
  const r = S.run;
  if (Listen.live) { $('[data-do=answer]').textContent = 'One moment…'; return Listen.stop(); }
  if (!listening()) { r.consent = true; return draw(); }
  Recorder.clear(); r.check = false;
  r.silent = '';
  Listen.start(wants(r), {
    changed: draw,
    hear(text) { if ($('[data-do=relisten]')) draw(); showLive(text); }, // words came after all, so the offer to start again goes
    done(guesses) { Local.set('listened', true); r.deaf = 0; heardAnswer(guesses); },
    fail(why) {
      Answers.unheard(why, Listen.tongue(wants(r)));
      if (/language|not-allowed/.test(why) && Local.get('ear')) { Local.set('ear', null); r.silent = 'Your phone can’t use that Spanish here, so I went back to United States.'; return draw(); }
      if (/not-allowed/.test(why) && !Local.get('listened')) { Local.set('listen', 'keys'); draw(); return say('Your phone won’t let this app listen. Use the microphone on your keyboard instead.'); }
      r.silent = why === 'no-speech' ? 'No words came through. Your answer isn’t marked.' : `Your phone gave me no sound (${why}). Your answer isn’t marked.`; draw();
    },
  });
  draw();
}
const CHECK = { '2027-01-01': 'Worth checking: a 2025 change in North Carolina law may have ended the written promise to appear. The courts’ page still described it on December 22, 2026.' };
function procedureView(r, step) {
  const text = `<p class="big read">${esc(step.text)}</p>${CHECK[r.day] ? `<p class="note">${CHECK[r.day]}</p>` : ''}`;
  if (r.phase === 'read') return `${text}<div class="foot">${button('phase', 'Cover it and explain it aloud', 'main', 'es')}</div>`;
  if (r.phase === 'rate') return `<h1>How did it go?</h1><div class="stack">${button('recall', 'I explained it all without looking', 'plain', 'clear')}${button('recall', 'I needed a look', 'plain', 'peek')}${button('recall', 'Not yet', 'plain', 'notyet')}</div>`;
  const es = r.phase === 'es';
  return `<h1>Explain it aloud in ${es ? 'Spanish' : 'English'}.</h1><p>As if someone who had never been to court had asked you.</p>${r.peek ? text : ''}
  <div class="foot two">${button('peek', r.peek ? 'Cover it' : 'Take a look', 'plain')}${button('phase', es ? 'Now in English' : 'Done', 'main', es ? 'en' : 'rate')}</div>`;
}

function readView(r, step) {
  const room = /exam day|without|photo ID/i.test(step.text) || r.day >= '2027-02-07';
  return `<p class="big read">${esc(step.text)}</p>${room ? `<dl>${PLAN.room.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}<div class="foot">${button('finish', 'Done', 'main')}</div>`;
}

const partButtons = act => `<div class="stack">${Object.entries(PARTS).map(([k, v]) => button(act, v, 'plain', k)).join('')}</div>`;

function drillView(r, step) {
  const t = r.now, words = step.text ? `<details><summary>What the plan says</summary><p>${esc(step.text)}</p></details>` : '';
  if (r.phase === 'ask') return `<h1>Which part was hardest in the mock exam?</h1><p>You haven’t marked it yet, so pick one to practise now.</p>${partButtons('weaknow')}`;
  if (t.t === 'script') return scriptView(r, t);
  if (t.t === 'sim') return simView(r);
  if (t.t === 'shadow') return shadowView(r);
  if (t.t === 'clips') return `<h1>${esc(t.title)}</h1><p>Play each clip once, interpret it aloud, then check it. How many did you get fully right?</p>${link(t.link)}
    <div class="pick">${Array.from({ length: t.of + 1 }, (_, n) => button('clips', n, 'plain', n)).join('')}</div>${words}`;
  if (t.t === 'ladder') return ladderView(r) + words;
  if (t.t === 'tally') return `<h1>${esc(t.title)}</h1><p>Record yourself, listen back, and count each slip.</p>${link(t.link)}
    ${counters(r)}
    ${wordForm('A word you didn’t know?')}<div class="foot">${button('tally', 'Save the count', 'main')}</div>${words}`;
  if (t.t === 'timer') return `<h1>${esc(t.title)}</h1><p>Record yourself with your phone’s recorder. You’ll need it to score this later.</p>${link(t.link)}
    <p class="timer" data-timer>${clock(remaining(r))}</p><div class="foot two">${button('timer', r.till ? 'Pause' : 'Start the timer', r.till ? 'plain' : 'main')}${button('next', 'Next', r.till ? 'main' : 'plain')}</div>${words}`;
  if (t.t === 'words') return `<h1>What did you miss?</h1><p>Add each term that tripped you up. They join your missed terms and come back as cards.</p>${wordForm('', true)}<div class="foot">${button('next', 'Done', 'main')}</div>${words}`;
  if (t.t === 'pickweak') return `<h1>Which part was weakest?</h1><p>${mockSummary(t.mock)}</p>${partButtons('pickweak')}`;
}
const counters = r => `<ul class="tally">${[['left', 'Left out'], ['added', 'Added'], ['changed', 'Meaning changed']].map(([k, v]) => `<li><b>${v}</b>${button('less', '−', 'plain', k)}<output>${r[k]}</output>${button('more', '+', 'plain', k)}</li>`).join('')}</ul>`;
const choices = (act, list, now) => `<div class="chips">${list.map(([v, l]) => button(act, l, String(v) === String(now) ? 'on' : 'plain', v)).join('')}</div>`;

// LadderStar keeps its own review. This keeps the parts worth tracking next to everything else.
function ladderView(r) {
  const last = ladder(docs()).filter(x => x.skill === r.skill && x.fix).pop();
  return `<h1>${PARTS[r.skill]} on LadderStar</h1>
  ${r.i == null ? choices('skill', [['sim', 'Simultaneous'], ['cons', 'Consecutive']], r.skill) : ''}
  ${last ? `<p class="note">Last time you wanted to fix this: ${esc(last.fix)}</p>` : ''}
  <p>${r.skill === 'sim' ? 'Choose Courtroom, from English into Español, like the exam.' : 'Choose Courtroom, and switch direction from one round to the next.'} Then come back and copy what matters from its review.</p>
  ${link(r.skill === 'sim' ? 'ladder' : 'laddercons')}
  ${r.skill === 'sim' ? `<p>${button('simhere', 'Practise here instead', 'plain')}</p><p class="count">Here you pick the case and speed, and your décalage is timed. LadderStar listens to you and writes its own review, which this app can’t do.</p>` : ''}
  <h3>Speaker speed</h3>${choices('pace', ['Slowest', 'Slow', 'Regular', 'Fast'].map(x => [x, x]), r.speed)}
  <h3>Minutes practised</h3>${choices('mins', [5, 10, 15, 20, 30].map(x => [x, x]), r.mins)}
  <h3>Slips in the review</h3>${counters(r)}
  <div class="form">${field('fix', 'The one thing to fix next time')}</div>
  <div class="foot">${button('ladder', 'Save the round', 'main')}</div>`;
}
const remaining = r => Math.max(0, r.till ? (r.till - Date.now()) / 1000 : r.rest);

function mockSummary(mock) {
  const n = mock === 1 ? 5 : 6, s = wholeRuns(docs()).filter(r => r.n === n && r.mode === 'score').pop(), c = s && scoreRun(s);
  const slips = skill => { const t = runs(docs()).filter(r => r.t === 'tally' && r.skill === skill && r.day === S.run.day).pop(); return t ? `${PARTS[skill]}: ${plural(t.left + t.added + t.changed, 'slip')}.` : ''; };
  return [c ? `Consecutive: kept ${c.of - c.lost} of ${c.of} details.` : '', slips('sight'), slips('sim')].filter(Boolean).join(' ') || 'Go by how it felt.';
}

/* Witness scripts: hear a line, interpret it, then mark what got lost ------ */

// Once you've heard a line: answer by voice, or record yourself.
const answerTools = r => !r.heard ? '' : (inBox(r) ? pulse(r) : '') + (Recorder.live || r.now.mode === 'mock' ? '' : voiceAnswer(r)) + (Recorder.works && !S.noMic && !hearing(r) && !r.consent && !byKeys() ? button('record', Recorder.live ? 'Stop recording' : 'Record it to listen back', Recorder.live ? 'small live' : 'small') : '');

function scriptView(r, t) {
  if (r.phase !== 'mark' && sceneOf(r)) return sceneView(r);
  if (r.phase !== 'mark' && isRally(r)) return rallyView(r);
  if (isSteal(r) && !(r.phase === 'mark' && r.stood != null)) return stealView(r);
  if (isSight(r)) return sightView(r);
  if (isDocket(r) && r.phase === 'meet') return docketMeet(r);
  if (isNotes(r) && r.phase === 'meet') return notesMeet(r);
  const script = scriptOf(t.n), { who, text: line } = lineOf(t.n, r.lines[r.at]), from = who === 'Q' ? 'en' : 'es', scene = sceneOf(r);
  const same = t.mode === 'same', to = target(r, t), into = to.lang === 'es' ? 'Spanish' : 'English', last = r.at + 1 === r.lines.length;
  const top = isSteal(r) ? fightTop(r) + rulingOn(r) : isRally(r) ? rallyTop(r) : isDocket(r) ? docketTop(r) : `<p class="count">${esc(script.title[0].toUpperCase() + script.title.slice(1))}, line ${r.at + 1}${r.trial ? '' : ` of ${r.lines.length}`}. ${scene ? esc(sideOf(scene, who, r.lines[r.at]).them) : who === 'Q' ? 'The lawyer' : 'The witness'}, in ${from === 'en' ? 'English' : 'Spanish'}.</p>`;
  if (r.phase === 'hear') {
    const mock = t.mode === 'mock', twice = mock || isNotes(r), spent = twice && r.repeats >= 2;
    return `${top}<div class="card hear">${isDocket(r) ? benchScene(r) + says(r, 74) : ''}
      ${button('play', r.heard ? (twice ? `Repeat, ${2 - r.repeats} left` : 'Play it again') : 'Play the line', `play ${from}`, r.heard && spent ? 'no' : '')}
      <p class="big">${same ? `Retell it in ${into}, without notes.` : t.mode === 'other' ? `Retell it in ${into}, without notes.` : isNotes(r) ? `Jot it down, then interpret it into ${into}.` : `Interpret it into ${into}.`}</p>
      ${Voice.missing(from) && !Voice.recorded ? `<p class="note">This device has no ${from === 'en' ? 'English' : 'Spanish'} voice. Record the script with your phone’s recorder, or read the line once and cover it.</p>` : ''}
      ${answerTools(r)}
    </div>
    <div class="foot">${!r.heard && !r.at ? `<p>${mock ? 'As on the exam, you get two repeats in all. Keep your phone’s recorder running on another device, if you have one, so you can score this on Monday.' : `<span data-sound>${nosound()}</span>`}${S.noMic ? ' Recording isn’t available here, so use Voice Memos if you want to hear yourself.' : ''}</p>` : ''}
    ${mock ? button('nextline', last ? 'Finish' : 'Next line', 'main') : hearing(r) ? '' : button('reveal', 'Show the answer', r.heard && !byVoice() ? 'main' : 'plain')}</div>`;
  }
  const missed = r.missed[r.lines[r.at]] || [];
  return `${top}<div data-verdict>${verdict(r, to.parts)}</div>
  <div class="said">${same ? '' : `<p lang="${from}">${esc(plain(line))}</p>`}<p class="answer" lang="${to.lang}">${keyed(to.parts, missed, 'miss', k => k, k => r.said && r.unsure?.includes(k))}</p></div>${isNotes(r) ? jotOf(r) : ''}
  <div data-help>${markHelp(r, to)}</div>${r.extra ? `<ul class="compare"><li class="doubt">${sign('unsure')}<p>I heard a “no” or “not” that isn’t in the line. Did it change the meaning?</p>${r.addedHere ? '' : `<div class="pills">${addedButton(r)}</div>`}</li></ul>` : ''}
  ${listenBack(r)}${r.said ? setRight(r, to.lang) : `<div class="pills">${addedButton(r)}</div>`}
  <div class="foot">
  ${scene ? button('takeit', r.trial ? 'Put it on the record' : fixing(r) ? 'Correct the record' : SHOWS[scene.kind].act, 'main') : isSteal(r) ? nextButton(r) : isRally(r) ? button('returned', returnLabel(r), 'main') : button('nextline', last ? 'Finish' : 'Next line', 'main')}</div>${hasTrust(r) ? pulse(r) : ''}`;
}

// What you should end up saying: our version in the other language, or the same line when you're only retelling it.
function target(r, t) {
  const { who, text: line, answer } = lineOf(t.n, r.lines[r.at]), from = who === 'Q' ? 'en' : 'es';
  return t.mode === 'same' ? { lang: from, parts: numbered(line).map(s => s.kind ? { k: s.k, text: s.text, versions: [s.text] } : s) } : { lang: from === 'en' ? 'es' : 'en', parts: answerParts(answer) };
}

// The answer with each detail to tap.
const keyed = (parts, lost, act, arg, unsure = () => false) => parts.map(p => p.versions ? `<span class="key ${unsure(p.k) ? 'unsure' : ''}" role="button" tabindex="0" aria-pressed="${lost.includes(p.k)}" data-do="${act}" data-arg="${arg(p.k)}">${esc(p.text)}</span>` : esc(p.text)).join('');
const markHelp = (r, { parts, lang }) => r.said && r.marked ? feedback(r, parts, lang) : lineHelp(r.now.n, r.lines[r.at], parts, r.missed[r.lines[r.at]] || [], lang);

// One line of a long text and our version of it, to mark after you've said it all.
const lineToMark = (id, i, n, missed, more = '') => { const { who, text, answer } = lineOf(id, i), [from, to] = who === 'Q' ? ['en', 'es'] : ['es', 'en'], parts = answerParts(answer), lost = missed[n] || [];
  return `<div class="said"><p lang="${from}">${esc(plain(text))}</p><p class="answer" lang="${to}">${keyed(parts, lost, 'lost', k => `${n}:${k}:${id}:${i}`)}</p><div data-help>${lineHelp(id, i, parts, lost, to)}</div>${more}</div>`; };
function toggle(lost, k, el) { const at = lost.indexOf(k); at < 0 ? lost.push(k) : lost.splice(at, 1); el.setAttribute('aria-pressed', at < 0); keep(); }

const UNANSWERED = { reply: null, fx: '', heard: false, addedHere: false, said: '', silent: '', sure: false, marked: null, check: false, consent: false, typed: false }; // a line before you've said anything
const carried = ({ reply, fx }) => ({ reply, fx }); // what you just did shows, and is spoken of, as the next line starts
function nextLine() {
  const r = S.run, t = r.now, i = r.lines[r.at], wasHeard = r.phase === 'hear' || t.mode !== 'score';
  if (t.mode !== 'mock') r.missed[i] ||= [];
  if (isDocket(r)) noted(r); r.added += r.addedHere ? 1 : 0; Recorder.clear();
  const words = (isDocket(r) || isNotes(r)) && courtWords(t.n, r.missed); if (words) r.marks = lostCards(words);
  if (r.at + 1 === r.lines.length) { finishTool({ t: 'script', n: t.n, mode: t.mode, pick: t.pick, lines: r.missed, added: r.added, repeats: r.repeats, ...r.slip && { slip: r.slip }, ...words }); return isDocket(r) && lastWord('Judge', 'done'); }
  go({ run: { ...r, at: r.at + 1, ...UNANSWERED, ...isRally(r) || isDocket(r) ? carried(r) : {}, phase: t.mode === 'score' ? 'mark' : 'hear' } });
  if (wasHeard && t.mode !== 'score') play();
}

function play() {
  Listen.cancel();
  const r = S.run, i = r.lines[r.at], { who, text: line, cut: own } = lineOf(r.now.n, i), lang = who === 'Q' ? 'en' : 'es', scene = sceneOf(r), script = scriptOf(r.now.n), [sound, cut] = isSteal(r) ? fightSound(r) : [scene ? tapeOf(scene) : script.tapeOf?.(i) || script.tape, own];
  const first = r.heard ? [] : before(r); if (r.heard) { if ((['mock', 'rally', 'steal', 'notes'].includes(r.now.mode) || r.trial) && r.repeats >= (isSteal(r) ? foeOf(r).repeats : 2)) return; r.repeats++; }
  r.heard = true; keep(); draw();
  const el = $('.play');
  if (!sound?.sound || !Voice.recorded) return Voice.say(plain(line), lang, el);
  sound.play([cut], (scene ? sideOf(scene, who, i).pitch : isRally(r) && playerOf(r.now.n).speed || 1) * Voice.speed, { deep: !!scene, begun: () => Voice.light(el), otherwise: () => Voice.instead(plain(line), lang, el) }, first);
}

/* After each step ---------------------------------------------------------- */

function endView(r, day) {
  const next = r.i == null ? -1 : day.steps.findIndex((s, i) => i > r.i && !docs()[stepId(day.date, i)]), rest = day?.course && next > 0;
  const say = r.kind === 'terms' ? termsResult(r) : r.results.some(x => x.mode === 'sim') ? simEnd(r.results.filter(x => x.mode === 'sim')) : r.results.length ? r.results.map(resultText).join('') : r.kind === 'procedure'
    ? `<h1>${{ clear: 'You know this one.', peek: 'Almost there.', notyet: 'It will come back.' }[r.recall]}</h1><p>Try it once more in your own words before bed. It takes a minute.</p>` : '<h1>Done.</h1>';
  if (['scene', 'rally', 'docket', 'notes', 'sight'].includes(r.results[0]?.mode) || r.results[0]?.t === 'shadow' || r.results[0]?.t === 'steal' || r.i == null && r.results[0]?.mode === 'sim') return say;
  return `${say}<div class="foot">${next < 0 ? button('leave', 'Finish', 'main') : rest
    ? `<p>Now your class. Log your hours after it, and one game that goes with it will be waiting.</p>${button('leave', 'Finish', 'main')}`
    : button('start', `Next: ${lower(stepName(day.steps[next]))}, ${day.steps[next].min} min`, 'main', next)}</div>`;
}

const keptOf = (s, checked) => `<h1>${checked ? 'You kept' : 'By your marks, you kept'} ${s.of - s.lost} of ${s.of} details.</h1>`;
const OWN_MARKS = '<p class="count">Counted from your own marks. It isn’t an exam score.</p>', endFoot = next => `<div class="foot">${OWN_MARKS}<div class="two">${button('leave', 'Finish', 'plain')}${next}</div></div>`;

function termsResult(r) {
  const seen = r.cards.filter(c => c.key in r.marks && !c.again), missed = seen.filter(c => !r.marks[c.key]);
  return `<h1>You had ${seen.length - missed.length} of ${plural(seen.length, 'card')}.</h1>${missed.length ? `<p>These come back until you get them right on two different days.</p>${termList(missed)}` : '<p>Nothing to repeat.</p>'}`;
}

function resultText(x) {
  if (x.t === 'clips') return `<h1>${x.right} of ${x.of} clips fully right.</h1>`;
  if (x.t === 'tally') { const n = x.left + x.added + x.changed; return `<h1>${n ? plural(n, 'slip') : 'No slips'} in ${lower(PARTS[x.skill])}.</h1>${n ? `<p>${x.left} left out, ${x.added} added, ${x.changed} with the meaning changed.</p>` : ''}${x.fix ? `<p>Next time: ${esc(x.fix)}</p>` : ''}`; }
  if (x.mode === 'scene') return sceneEnd(x);
  if (x.mode === 'rally') return rallyEnd(x);
  if (x.t === 'steal') return stealEnd(x);
  if (x.mode === 'docket') return docketEnd(x);
  if (x.mode === 'notes') return notesEnd(x);
  if (x.t === 'shadow') return shadowEnd(x);
  if (x.mode === 'sight') return sightEnd(x);
  if (x.mode === 'mock') return '<h1>The scripted part is done.</h1><p>You’ll mark it on scoring day.</p>';
  const s = scoreRun(x), heavy = Object.values(x.lines).some(m => m.length > 3);
  return `<h1>You kept ${s.of - s.lost} of ${s.of} details.</h1>${s.lost ? workOn(worstOf(x)) : '<p>Nothing was lost.</p>'}
  ${x.added ? `<p>You added something in ${plural(x.added, 'line')}.</p>` : ''}${heavy ? '<p>You lost more than three details in one line. Your plan says to go back to the previous script for a day when that happens.</p>' : ''}`;
}

/* Progress ----------------------------------------------------------------- */

const bar = (parts, total) => `<div class="bar">${parts.map(([n, cls]) => n ? `<i class="${cls}" style="width:${n / total * 100}%"></i>` : '').join('')}</div>`;

function progressView() {
  const all = docs(), h = termHistory(all), terms = allTerms(all), count = { solid: 0, learning: 0, missed: 0, new: 0 }, tip = advice(all);
  terms.forEach(t => count[termState(h[t.key])]++);
  const whole = wholeRuns(all), kinds = lostByKind(scriptRuns(all).filter(r => r.mode !== 'sim')).sort((a, b) => b.lost - a.lost), others = runs(all).filter(r => r.t === 'tally' || r.t === 'clips'), stars = ladder(all);
  const past = PLAN.days.filter(d => d.date <= iso()), on = new Set(byTime(all).filter(d => PRACTICE.includes(d.type)).map(d => d.day)), did = past.filter(d => on.has(d.date)).length;
  return `<header class="pad"><h1>${tip ? esc(tip.head) : 'Your progress starts with your first session.'}</h1>
    <p>${tip ? esc(tip.body) : 'Finish an interpreting drill and this page will tell you what you lose most.'}</p></header>
  <section>
    ${button('report', 'Your weekly slip report', 'plain')}
    <h2>Terms</h2>
    <p><b class="fig">${count.solid}</b> of ${terms.length} solid. A term is solid once you get it right on two different days in a row.</p>
    ${bar([[count.solid, 'a'], [count.learning, 'b'], [count.missed, 'c']], terms.length)}
    <p class="key-line"><span><i class="a"></i>Solid ${count.solid}</span><span><i class="b"></i>Learning ${count.learning}</span><span><i class="c"></i>Missed ${count.missed}</span><span><i></i>Not seen ${count.new}</span></p>

    ${missedView(all)}
    ${recordsView(all)}
    ${triesView(all)}

    <h2>Consecutive</h2>
    ${whole.length ? `<p>Details kept each time you went through a whole script.</p><ul class="rows">${whole.slice(-10).map(r => { const s = scoreRun(r); return `<li><b>${short(r.day)}</b><span>Script ${r.n}</span>${bar([[s.of - s.lost, 'a']], s.of)}<i>${s.of - s.lost} of ${s.of}</i></li>`; }).join('')}</ul>` : '<p>Your first whole script shows up here.</p>'}
    ${kinds.length ? `<h3>What gets lost</h3><ul class="rows wide">${kinds.map(k => `<li><b>${KINDS[k.kind].name}</b>${bar([[k.lost, 'c']], k.of)}<i>${k.lost} of ${k.of}</i></li>`).join('')}</ul>` : ''}

    ${deliveryStats(all)}

    <h2>Simultaneous, sight and LadderStar</h2>
    ${stars.length ? `<p>LadderStar: ${plural(stars.length, 'round')}, ${plural(Math.round(stars.reduce((n, r) => n + (r.mins || 0), 0)), 'minute')}.</p>` : ''}
    ${others.length ? `<ul class="log">${others.slice(-12).reverse().map(r => `<li><b>${short(r.day)}</b><span>${esc(r.title)}</span><i>${r.t === 'clips' ? `${r.right} of ${r.of} right` : `${r.left} left out, ${r.added} added, ${r.changed} changed`}${r.speed ? `, ${esc(lower(r.speed))} speed` : ''}${r.fix ? `. To fix: ${esc(r.fix)}` : ''}</i></li>`).join('')}</ul>` : '<p>Your counts from each recording show up here.</p>'}

    <h2>Days</h2>
    <p>You practised on ${did} of ${plural(past.length, 'day')} so far, ${plural(minutes(all), 'minute')} in all.</p>
    <div class="grid">${PLAN.days.map(d => `<button class="${dayState(all, d)} ${d.date === iso() ? 'now' : ''}" data-do="day" data-arg="${d.date}" aria-label="${pretty(d.date)}, ${{ full: 'done', course: 'terms done', part: 'started' }[dayState(all, d)] || 'not done'}">${local(d.date).getDate()}</button>`).join('')}</div>

    <p class="fine">Everything here comes from your own marks. It isn’t an exam score, and it can’t tell you whether you’ll pass. The details to listen for were picked for this app, not by exam raters, and nobody has checked the sample answers. Most of the Spanish terms are on a court’s own list, and each one’s word help says which court.</p>
    <h2>Voice</h2>
    <div class="two">${[['recorded', 'Recorded'], ['phone', 'Phone’s voice']].map(([v, l]) => button('voice', l, Voice.recorded === (v === 'recorded') ? 'on' : 'plain', v)).join('')}</div>
    <p>Recordings play with your phone on silent. The phone’s own voice is there as a spare, and silent mode mutes it.</p>
    <div class="three">${[[.85, 'Slower'], [1, 'Normal'], [1.15, 'Faster']].map(([v, l]) => button('speed', l, Voice.speed === v ? 'on' : 'plain', v)).join('')}</div>
    <h2>Answering by voice</h2>
    ${choices('listen', [['keys', 'Keyboard’s microphone'], ...Listen.inGames ? [['app', 'Show my words as I speak']] : [], ['', 'Off']], byVoice() || '')}
    <p>${byKeys() ? 'You tap the box, then the microphone on your keyboard, and your words show up as you speak. Add Spanish once, in your iPhone’s Settings under General, Keyboard, Keyboards.' : listening() ? 'The app listens to each answer, and your words show up as you speak. If it stops hearing you, your keyboard is one tap away.' : byVoice() ? 'Your next answer asks which way you want.' : 'Off. You mark your answers yourself.'}${byVoice() ? ' Your phone may send what you say to Apple to turn it into text.' : ''}</p>
    ${byKeys() || byVoice() && Listen.Api ? button('hearing', 'Check how well it hears you', 'plain') : ''}
    ${reportList()}
    ${misheardList()}
    ${resetView()}
    <h2>Backup</h2>
    <p>${HOME ? 'Your entries live only on this phone, so copy them somewhere safe now and then.' : 'Copy your entries to keep a spare, or to move them to another version of this app.'} A copy also holds the words you fixed, the marks you flagged, your book cases and your settings.</p>
    <p>This app holds <b>${plural(Backup.size(), 'saved item')}</b>. After a move, the old and the new app should show the same number.</p>
    ${button('copy', 'Copy all my entries', 'plain')}
    <details class="form"><summary>Bring entries back</summary><label for="r-text">Paste the copied entries</label><textarea id="r-text" rows="3">${esc(S.form['r-text'])}</textarea>${button('restore', 'Add them', 'plain')}</details>
    <p class="fine">Version ${VERSION}, from ${new Date(document.lastModified).toLocaleString('en-US', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.</p>
  </section>`;
}

// Starting over hides the scores from before now. Nothing is erased, so you can always bring them back.
function resetView() {
  const since = Local.get('since');
  return `<h2>Start your stats over</h2>${S.reset ? `<div class="note"><p>Your scores, bests, fights, décalage and what gets lost go back to zero. First contact’s story starts from the beginning again. Your rounds stay saved, and so do your study days and minutes, your terms, your mock exams and your class. You can bring the old numbers back.</p>${button('copy', 'Copy all my entries first', 'plain')}<div class="two">${button('resetask', 'Not now', 'plain')}${button('reset', 'Start over', 'main')}</div></div>`
    : `<p>${since ? `Your numbers count from ${short(iso(new Date(since)))}. The ones from before are still saved.` : 'Puts the numbers from your games and drills back to zero. Nothing is erased.'}</p>${button('resetask', since ? 'Start over again' : 'Start my stats over', 'plain')}${since ? button('resetback', 'Bring my old numbers back', 'plain') : ''}`}`;
}

/* Class --------------------------------------------------------------------- */

const classDoc = all => all.class;
const hoursOf = all => byTime(all).filter(d => d.type === 'hours');
const FOCUS = ['Consecutive', 'Simultaneous', 'Sight translation', 'Note-taking', 'Legal terms', 'Court procedure'];
const classNotes = all => byTime(all).filter(d => d.type === 'note').reverse();
function classFocus(all) { const n = classNotes(all).find(n => n.focus); return n && (Date.now() - n.at < 3 * 864e5) ? n.focus : ''; }

function hoursRow(all) {
  const c = classDoc(all), mins = hoursOf(all).reduce((n, h) => n + h.min, 0), now = hoursOf(all).filter(h => h.day === iso()).reduce((n, h) => n + h.min, 0);
  if (!c && iso() <= LASTCLASS) return startCourse();
  if (onCourse(all)) return courseRow(all);
  if (!c) return `<p class="note">Taking a class? ${button('tab', 'Add it', 'link', 'class')} and log your hours here.</p>`;
  const left = Math.max(0, c.hours * 60 - mins), days = c.by ? Math.round((local(c.by) - local(iso())) / 864e5) + 1 : 0, h = m => `${Math.round(m / 6) / 10} h`;
  return `<div class="hours"><h2>${esc(c.name)}</h2><p>${h(mins)} of ${c.hours} h done${now ? `, ${h(now)} today` : ''}.${left && days > 0 && iso() >= START ? ` ${h(left / days)} a day gets you there by ${short(c.by)}.` : !left ? ' That’s all of it.' : ''}</p>
  ${bar([[Math.min(mins, c.hours * 60), 'a']], c.hours * 60)}<div class="three">${[[30, '+30 min'], [60, '+1 h']].map(([m, l]) => button('hours', l, 'plain', m)).join('')}${button('unhours', 'Undo', 'quiet')}</div></div>`;
}

const field = (id, label, more = '') => `<label for="${id}">${label}</label><input id="${id}" value="${esc(S.form[id])}" ${more}>`;
const wordForm = (title, open) => { const f = `${field('w-en', 'In English', 'autocapitalize="off"')}${field('w-es', 'In Spanish', 'lang="es" autocapitalize="off"')}${button('word', 'Add the word', 'plain')}${S.said ? `<p role="status">${esc(S.said)}</p>` : ''}`; return open ? `<div class="form">${f}</div>` : `<details class="form" ${S.form['w-en'] || S.said ? 'open' : ''}><summary>${title}</summary>${f}</details>`; };

function classView() {
  const all = docs(), c = classDoc(all), h = termHistory(all), notes = classNotes(all), mine = words(all).reverse();
  const setup = !c || S.editClass;
  return `<header class="pad"><h1>${setup ? 'Which class are you taking?' : 'What was new to you in class?'}</h1>
    ${setup ? `<div class="form">${field('c-name', 'Class')}${field('c-hours', 'Hours in all', 'inputmode="decimal"')}${field('c-by', 'Finish by', 'type="date"')}${button('class', 'Save', 'main')}${c ? button('noclass', 'Cancel', 'quiet') : ''}</div>`
    : S.form.asked ? `<p>And what do you want to practise more?</p><div class="chips">${FOCUS.map(f => button('note', f, 'plain', f)).join('')}${button('note', 'Nothing in particular', 'quiet', '')}</div>`
    : `<div class="form"><label for="n-text">In your own words, a line or two</label><textarea id="n-text" rows="3">${esc(S.form['n-text'])}</textarea>${button('asknote', 'Next', 'main')}</div>`}
  </header>
  <section>
    ${!c ? hoursRow(all) : setup ? '' : hoursRow(all) + button('editclass', 'Change the class', 'quiet')}
    <h2>Words from class</h2><p>They join your daily cards until they’re solid.</p>${wordForm('', true)}
    ${mine.length ? `<ul class="six">${mine.map(w => `<li><b>${esc(w.en)}</b><span lang="es">${esc(w.es) || 'No Spanish yet'}</span><em>${{ solid: 'Solid', missed: 'Missed', learning: 'Learning', new: 'New' }[termState(h[w.id])]}</em>${button('edit', 'Edit', 'link', w.id)}${button('drop', 'Delete', 'link', w.id)}</li>`).join('')}</ul>` : ''}
    <h2>Your notes</h2>
    ${notes.length ? `<ul class="notes">${notes.map(n => `<li><b>${short(n.day)}</b><p>${esc(n.text)}</p>${n.focus ? `<em>More ${esc(lower(n.focus))}</em>` : ''}${button('drop', 'Delete', 'link', n.id)}</li>`).join('')}</ul>` : '<p>Answer the question above after each class and your notes build up here.</p>'}
    <p class="fine">Write in your own words and leave the course’s own material out, since it belongs to the school.</p>
  </section>`;
}

/* Taps ---------------------------------------------------------------------- */

const saidInBox = () => { const text = take('said')[0].replace(/\s+/g, ' '); if (!text) say('Say or type your answer first.'); else $('#said').blur(); Listen.how = { by: 'keyboard' }; return text; };
const take = (...ids) => { const v = ids.map(id => (S.form[id] || '').trim()); ids.forEach(id => delete S.form[id]); return v; };
const acts = {
  ...lawyerActs, ...sceneActs, ...rallyActs, ...stealActs, ...pickActs, ...docketActs, ...notesActs, ...shadowActs, ...reportActs, ...sightActs, ...deliveryActs, ...caseActs, ...simActs, ...examActs, ...courseActs,
  resetask() { S.reset = !S.reset; draw(); }, reset() { Local.set('since', Date.now()); S.reset = false; go({}); say('Your stats start from now.'); }, resetback() { Local.set('since', null); go({}); say('Your old numbers are back.'); },
  tab(t) { S.reset = false; Listen.cancel(); go({ tab: t, date: null, pick: null }); }, today: () => go({ tab: 'today', date: null }), days: () => go({ tab: 'days' }), day: d => go({ tab: 'today', date: d === today().date ? null : d }),
  start: i => start(+i), leave() { if (simLeaves(S.run)) return; if (Listen.quiet && !isSight(S.run) && S.tab !== 'hearing') Answers.unheard('closed', Listen.tongue(wants(S.run))); if (S.run.kind === 'lawyer' && S.run.row && S.run.phase !== 'end') endRound(); keepPart(S.run); Listen.cancel(); Voice.hush(); Recorder.drop(); Awake.let(); go({ run: null, said: '', exam: unfinished(S.run) || S.exam }); },
  phase: p => { S.run.phase = p; S.run.peek = S.run.consent = false; delete S.form.said; go({}); }, peek() { S.run.peek = !S.run.peek; go({}); },
  say: (text, el) => Voice.say(text, 'es', el),
  quiz() { S.run.phase = 'ask'; go({}); },
  card(right) {
    const r = S.run, c = r.cards[r.at];
    if (!(c.key in r.marks)) r.marks[c.key] = +right;
    if (!+right) { r.cards.push({ ...c, again: true }); if (WORDS[c.key]) { r.phase = 'help'; return go({}); } }
    acts.nextcard();
  },
  nextcard() { const r = S.run; Voice.hush(); if (r.at + 1 === r.cards.length) return finishStep(); r.at++; r.phase = 'ask'; r.said = r.silent = ''; r.typed = false; go({}); },
  answer: () => answer(), listen(v) { // chosen once, for every line and every game
    const r = S.run; Local.set('listen', v || null); if (Listen.live) { Answers.unheard('changed to the keyboard', Listen.tongue(wants(r))); Listen.cancel(); } if (r) { r.consent = false; r.silent = ''; }
    if (listening() && r && !isSight(r)) return answer(); draw(); $('#said')?.focus();
  },
  livewords() { S.run.consent = true; draw(); },
  keysnow() { // the phone didn't hear you, so your keyboard takes this one answer, and the second time it takes them all
    const r = S.run; Answers.unheard('the keyboard took over', Listen.tongue(wants(r))); Listen.cancel(); r.silent = ''; r.deaf = (r.deaf || 0) + 1; r.typed = r.deaf < 2;
    if (!r.typed) { Local.set('listen', 'keys'); say('Your phone stopped hearing you twice, so your keyboard stays on. You can switch back under the box.'); } draw(); $('#said')?.focus();
  },
  typed() { const text = saidInBox(); if (text) { Patience.checked(); heardAnswer([text]); markAnswer(); } },
  marks: markAnswer, again() { const r = S.run; Misheard.add(r.raw, r.said, Listen.tongue(wants(r))); r.check = false; answer(); }, relisten() { Answers.unheard('started again', Listen.tongue(wants(S.run))); Listen.cancel(); answer(); },
  ...misheardActs, ...feedbackActs, ...hearingActs,
  recall: how => finishStep({ recall: how }), finish: () => finishStep(), next: () => finishTool(),
  play: no => no || play(),
  async record() {
    if (Recorder.live) { await Recorder.stop(); return draw(); }
    Voice.hush();
    try { await Recorder.start(); } catch { S.noMic = true; }
    draw();
  },
  async reveal() { delete S.form.said; Voice.hush(); await Recorder.stop(); S.run.phase = 'mark'; go({}); },
  miss(k, el) {
    const r = S.run, i = r.lines[r.at], m = r.missed[i] ||= []; toggle(m, +k, el);
    const to = target(r, r.now); Answers.mine(m); $('[data-help]').innerHTML = markHelp(r, to); $('[data-verdict]').innerHTML = verdict(r, to.parts); if (isRally(r)) $('[data-do=returned]').textContent = returnLabel(r); if (isSteal(r)) redraw(); // his point can turn into yours
  },
  lost(arg, el) {
    const [n, k, id, i] = arg.split(':'), m = S.run.missed[n] ||= [], { who, answer } = lineOf(id, i); toggle(m, +k, el);
    el.closest('.said').querySelector('[data-help]').innerHTML = lineHelp(id, i, answerParts(answer), m, who === 'Q' ? 'es' : 'en'); if (S.run.kind !== 'exam') $('.foot .main').textContent = isSight(S.run) || S.run.checks ? sightNext(S.run) : 'See how it went';
  },
  added() { S.run.addedHere = !S.run.addedHere; keep(); draw(); }, nextline: nextLine,
  clips: n => finishTool({ t: 'clips', title: S.run.now.title, right: +n, of: S.run.now.of }),
  more: k => { S.run[k]++; keep(); draw(); }, less: k => { S.run[k] = Math.max(0, S.run[k] - 1); keep(); draw(); },
  tally() { const r = S.run; finishTool({ t: 'tally', skill: r.now.skill, title: r.now.title, left: r.left, added: r.added, changed: r.changed }); },
  ladderlog() { const tool = { t: 'ladder', skill: 'sim' }; openGame('', tool, openTool(tool)); },
  skill(k) { S.run.skill = k; keep(); draw(); }, pace(v) { S.run.speed = S.lastSpeed = v; keep(); draw(); }, mins(v) { S.run.mins = S.run.mins === +v ? null : +v; keep(); draw(); },
  ladder() {
    const r = S.run, [fix] = take('fix'), mins = r.mins ?? Math.round((r.away || 0) / 60); if (r.mins != null) r.away = r.mins * 60;
    finishTool({ t: 'tally', ladder: true, skill: r.skill, title: `LadderStar, ${lower(PARTS[r.skill])}`, left: r.left, added: r.added, changed: r.changed, speed: r.speed, mins, fix });
  },
  timer() { const r = S.run; if (r.till) { r.rest = remaining(r); r.till = 0; } else r.till = Date.now() + r.rest * 1000; keep(); draw(); },
  weaknow(part) { const r = S.run, t = part === 'cons' ? { t: 'script', n: r.day < '2027-02-01' ? 5 : 6, mode: 'interpret', pick: 'all' } : part === 'sim' ? { t: 'ladder', skill: 'sim' } : { t: 'tally', skill: part, link: 'en', title: PARTS[part] }; go({ run: { ...r, ...openTool(t) } }); },
  pickweak: part => finishStep({ weak: { mock: S.run.now.mock, part } }),
  missed() {
    const cards = shuffle(mostMissed(docs()).list).map(({ key, set, en, es }, i) => ({ key, set, en, es, flip: i % 2 }));
    go({ run: { day: today().date, i: null, kind: 'terms', phase: 'ask', sec: 0, results: [], cards, at: 0, marks: {} } });
  },
  voice(v) { Voice.recorded = v !== 'phone'; Local.set('voice', v); draw(); Voice.say('el juez, la jueza', 'es'); },
  speed(v) { Voice.speed = +v; Local.set('speed', +v); draw(); Voice.say('el juez, la jueza', 'es'); },
  copy(_, el) { navigator.clipboard.writeText(Backup.text()).then(() => el.textContent = `Copied ${plural(Backup.size(), 'saved item')}`, () => el.textContent = 'Copying isn’t allowed here'); },

  restore() {
    let copy, came; try { copy = JSON.parse(S.form['r-text']); } catch {} if (!copy || typeof copy !== 'object') return say('That doesn’t look like copied entries.');
    try { came = Backup.add(copy); } catch (e) { return say(e.message); }
    const news = came.added ? `Added ${plural(came.added, 'saved item')}.` : came.learned ? 'Your settings are back.' : 'Nothing new in there.'; take('r-text');
    if (came.learned) { S.told = news; keep(); location.reload(); } go({}); say(news); // what the phone learned is read when the app opens
  },

  class() {
    const hours = parseFloat(S.form['c-hours']); if (!(S.form['c-name'] || '').trim() || !(hours > 0)) return say('Add a name and the number of hours.');
    const [name, , by] = take('c-name', 'c-hours', 'c-by'); Store.save('class', { type: 'class', name, hours, by, at: Date.now() }); go({ editClass: false });
  },
  editclass() { const c = classDoc(docs()); Object.assign(S.form, { 'c-name': c.name, 'c-hours': String(c.hours), 'c-by': c.by }); go({ editClass: true }); }, noclass() { take('c-name', 'c-hours', 'c-by'); go({ editClass: false }); },
  hours(m) { const at = Date.now(); Store.save('hours-' + at, { type: 'hours', day: iso(), min: +m, at }); },
  unhours() { const last = hoursOf(docs()).pop(); if (last) Store.remove(last.id); },
  asknote() { if (!(S.form['n-text'] || '').trim()) return say('Write a line first.'); go({ form: { ...S.form, asked: true } }); },
  note(focus) { const at = Date.now(), [text] = take('n-text'); delete S.form.asked; Store.save('note-' + at, { type: 'note', day: iso(), text, focus, part: COURSE.indexOf(coursePlace(docs()).today), at }); go({}); say('Note saved.'); },
  word() {
    if (!(S.form['w-en'] || '').trim()) return say('Add the English word.');
    const at = Date.now(), old = S.form.editing && docs()[S.form.editing], id = old ? S.form.editing : 'word-' + at, [en, es] = take('w-en', 'w-es'), held = !old && heldTerm(en, es); delete S.form.editing;
    if (held) { Store.save('extra-' + at, { type: 'extra', kind: 'terms', day: iso(), min: 0, at, cards: { [held.key]: 0 }, part: 'your class' }); draw(); return say(`“${held.en}” is ${held.es}. It’s in the app already, so it goes back in your cards and hides in your games.`); }
    Store.save(id, { type: 'word', day: iso(), at, ...old, en, es }); draw(); say(`Added “${en}”.`); $('#w-en')?.focus();
  },
  edit(id) { const w = docs()[id]; S.form['w-en'] = w.en; S.form['w-es'] = w.es; S.form.editing = id; draw(); $('#w-en').focus(); },
  drop(id) { const { ...old } = docs()[id]; Store.remove(id); say('Deleted.', () => Store.save(id, old)); },
  undo() { S.undo?.(); say(''); },
};

let hide;
function say(text, undo) {
  S.undo = undo; clearTimeout(hide); $('#toast').innerHTML = text ? `<span>${esc(text)}</span>${undo ? button('undo', 'Undo', 'link') : ''}` : '';
  hide = setTimeout(() => $('#toast').innerHTML = '', undo || text.length > 60 ? 8000 : 3000);
}

const typing = () => /INPUT|TEXTAREA/.test(document.activeElement?.tagName);
const TABS = { today: 'Today', games: 'Games', exam: 'Exam', progress: 'Progress', class: 'Class' };
const ICONS = { exam: 'M12 3.5l8.5 4v1.5h-17V7.5zM5.5 9v8M10 9v8M14 9v8M18.5 9v8M4 17h16M3 20.5h18', games: 'M7.5 7.5h9a5 5 0 0 1 4.9 6l-.6 2.9a2.2 2.2 0 0 1-3.9.9L15 15H9l-1.9 2.3a2.2 2.2 0 0 1-3.9-.9l-.6-2.9a5 5 0 0 1 4.9-6zM8 9.8v3M6.5 11.3h3M15.5 10.5h.01M17.5 12.3h.01', today: 'M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V8A1.5 1.5 0 0 1 5 6.5zM8 3.5v5M16 3.5v5M8.5 14.5l2.5 2.5 4.5-5', progress: 'M5 20v-6M12 20V5M19 20v-10', class: 'M12 6.5C10 5 7 4.5 3.5 4.5v13c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-13C17 4.5 14 5 12 6.5zM12 6.5v13' };
const SAVING = { stuck: 'Not saved to your account yet. It’s kept on this device and will be sent when you’re back online.', late: 'Your earlier entries are taking a while to load.', off: HOME ? '' : 'Saving to your account isn’t available here, so entries stay in this browser.' };

function draw() {
  const view = S.run ? runView() : ({ today: todayView, games: gamesView, exam: examTab, days: daysView, hearing: hearingView, report: reportView, progress: progressView, class: classView }[S.tab] || todayView)();
  $('#app').innerHTML = view; document.body.classList.toggle('running', !!S.run);
  $('nav').innerHTML = Object.entries(TABS).map(([k, v]) => `<button data-do="tab" data-arg="${k}" ${S.tab === k || { days: 'today', hearing: 'progress', report: 'progress' }[S.tab] === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>${v}</button>`).join('');
  $('#saving').textContent = SAVING[Store.state] || '';
}

function tap(e) {
  const el = e.target.closest('[data-do]'); if (!el || e.type === 'keydown' && !(el.matches('.key') && ['Enter', ' '].includes(e.key))) return;
  if (e.type === 'keydown') e.preventDefault();
  acts[el.dataset.do](el.dataset.arg, el);
}
document.addEventListener('click', tap); document.addEventListener('keydown', tap);
document.addEventListener('keydown', e => { if (e.target.id === 'said' && e.key === 'Enter') { e.preventDefault(); e.target.closest('.form').querySelector('button').click(); } });
// The keyboard covers the bottom of the page, so the box and its button move up above it.
const aboveKeyboard = () => { const form = $('.said')?.getBoundingClientRect(), seen = window.visualViewport; if (form && seen) scrollBy(0, Math.max(0, form.bottom + 12 - seen.offsetTop - seen.height)); };
document.addEventListener('focusin', e => { if (e.target.id === 'said') setTimeout(aboveKeyboard, 400); });
// Your keyboard's microphone gets the sound to itself, once the line is over. You can open the keyboard while they still speak.
const lendMic = () => typing() && Voice.player.paused && Mic.ready();
document.addEventListener('focusin', lendMic); Voice.player.addEventListener('pause', lendMic);
document.addEventListener('input', e => { S.form[e.target.id] = e.target.value; keep(); if (e.target.id === 'said') aboveKeyboard(); });
document.addEventListener('focusout', () => setTimeout(() => S.stale && !typing() && (S.stale = false, draw())));

// Only time with the page in view counts.
function clockBeat() {
  const r = S.run; if (!r || document.hidden || r.phase === 'end') return;
  r.sec++; const c = $('[data-clock]'), t = $('[data-timer]');
  if (c) c.textContent = clock(r.sec); if (t) t.textContent = clock(remaining(r)); if (r.sec % 5 === 0) keep();
}
// What moves by itself on a screen starts here, once every part of the app is in.
for (const [beat, ms] of [[clockBeat, 1000], [micBeat, 100], [simBeat, 120], [shadowBeat, 200], [sightBeat, 200], [examBeat, 200], [() => Patience.watch(), 250]]) setInterval(beat, ms);
// Practising on another site counts too: the clock runs from the tap on its link until you're back, up to 40 minutes.
document.addEventListener('click', e => { if (S.run && e.target.closest('[data-away]')) { S.run.out = Date.now(); keep(); } });
const back = () => { const r = S.run; if (document.hidden || !r?.out || Date.now() - r.out < 5000) return; r.away = (r.away || 0) + Math.min(2400, (Date.now() - r.out) / 1000); r.out = 0; keep(); };
document.addEventListener('visibilitychange', () => { if (S.run?.phase === 'talk') { if (isSim(S.run)) keepPart(S.run); Listen.cancel(); Voice.hush(); Recorder.drop(); S.run.phase = 'ready'; go({}); } }); // a call or another app cut the lawyer off
document.addEventListener('visibilitychange', back); addEventListener('pageshow', back);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.opened !== iso()) { S.opened = iso(); if (!S.run) go({ date: null }); } });

// A saved change from another device redraws the page, but never under someone's typing or in the middle of a line.
Store.changed = () => { if (typing()) S.stale = true; else if (!S.run) draw(); else if ($('#saving')) $('#saving').textContent = SAVING[Store.state] || ''; };
Cases.load(); delete S.noListen; delete S.noMic; if (S.run) S.run.consent = false; if (S.run?.said && !S.run.guesses) S.run.guesses = [S.run.said];
if (S.run && S.run.i != null && (!dayOf(S.run.day) || S.run.day > iso())) S.run = null;
Voice.loaded = () => document.querySelectorAll('[data-sound]').forEach(el => el.textContent = nosound());
Voice.failed = () => say('Your phone’s voice didn’t start. Close the app fully, open it again and try once more.');
if (['talk', 'wait'].includes(S.run?.phase)) S.run.phase = 'ready';
if (S.run?.phase === 'listen') S.run.phase = 'mark'; // the recording is gone after a restart
S.run?.checks?.forEach(c => { c.n ??= S.run.now.n; c.row ??= c.i; }); // a paper left open in version 57 or before
if (S.run?.how === 'follow') Object.assign(S.run, simTool()); // a round left open in the trial below
if (S.run && isSim(S.run)) Court.load();
Mini.open(); // rounds that were still waiting for your mini PC
if (S.run?.kind === 'exam') reopenExam(S.run);
if (S.run?.kind === 'lawyer') Lawyer.load();
if (S.run && sceneOf(S.run)) tapeOf(sceneOf(S.run)).load();
if (S.run && isSteal(S.run) && !S.run.fight && S.run.phase !== 'end') S.run = null; // a match left open from before the fights
if (S.run && (isRally(S.run) || isNotes(S.run))) scriptOf(S.run.now.n).tape.load();
if (S.run && isShadow(S.run)) shadowTape(S.run).load();
if (S.run?.fight) loadRound(S.run);
if (S.run && isDocket(S.run)) loadDocket(S.run);
if (S.run) loadTalk(S.run);
draw(); Store.open(); if (S.told) { say(S.told); delete S.told; keep(); }
if (HOME && location.protocol === 'https:' && navigator.serviceWorker) {
  const updating = navigator.serviceWorker.controller; // a newer version shows at once and keeps your place, unless you're typing or recording
  navigator.serviceWorker.addEventListener('controllerchange', () => updating && !['talk', 'go'].includes(S.run?.phase) && !typing() && !Recorder.live && !Recorder.url && !Listen.live && location.reload());
  navigator.serviceWorker.register('sw.js').then(reg => document.addEventListener('visibilitychange', () => document.hidden || reg.update().catch(() => {})), () => {});
}
