// The 28-hour course next to the plan. Its nine parts and their hours come from the school's public outline, in our own words, and each part has the game that practises it.
// Where you are is worked out from the hours you log, so there's nothing else to keep up to date.
const COURSE = [
  { name: 'How the exam works and is scored', h: 3, act: 'steal', why: 'The exam counts small details, and here you catch the one that got changed.' },
  { name: 'A first try at all three skills', h: 3, act: 'contact', why: 'Both languages, back and forth, to warm up.' },
  { name: 'Sight translation, how to do it', h: 3, act: 'sight', skill: 'sight', why: 'Two minutes to read a page, then four to interpret it aloud.' },
  { name: 'Sight translation, practice', h: 5, act: 'sight', skill: 'sight', why: 'A new page, in the other direction from last time.' },
  { name: 'Consecutive, how to do it', h: 3, act: 'rally', skill: 'cons', why: 'One sentence that keeps growing, for your memory.' },
  { name: 'Consecutive, practice', h: 3, act: 'witness', skill: 'cons', why: 'A witness who rambles, and a lawyer who objects to your words.' },
  { name: 'Simultaneous, how to do it', h: 2, act: 'lawyer', skill: 'sim', why: 'Keep up while the lawyer gets faster.' },
  { name: 'Simultaneous, practice', h: 3, act: 'sim', skill: 'sim', why: 'Pick a case, start slow, and see how far behind the speaker you stay.' },
  { name: 'Vocabulary', h: 3, act: 'docket', why: 'Short matters built around the terms you’ve missed.' },
];
const HOURS = COURSE.reduce((n, p) => n + p.h, 0);
const LASTCLASS = PLAN.days.filter(d => d.course).at(-1).date;
const onCourse = all => classDoc(all)?.hours === HOURS;

// Your hours fill the parts in order. Saying you're on another part saves an entry with no minutes, and the hours after it go there.
function coursePlace(all) {
  const left = COURSE.map(p => p.h * 60), today = {}, open = from => [...left.keys()].map(i => (from + i) % left.length).find(i => left[i]) ?? -1;
  let at = 0;
  for (const h of hoursOf(all)) {
    at = h.part ?? at;
    for (let min = h.min; min > 0 && (at = open(at)) >= 0;) { const put = Math.min(min, left[at]); left[at] -= put; min -= put; if (h.day === iso()) today[at] = (today[at] || 0) + put; }
    if (at < 0) break;
  }
  const most = Object.keys(today).sort((a, b) => today[b] - today[a] || b - a)[0]; // the part you spent most of today on, or the later one when level
  return { left, now: open(Math.max(0, at)), today: most == null ? null : COURSE[most] };
}

const startCourse = () => `<div class="hours"><h2>Your 28-hour course</h2><p>Nine parts, about four hours a day until ${short(LASTCLASS)}. Log your hours here, and each part brings its own game.</p>${button('startcourse', 'Start my course', 'main')}</div>`;
const finished = all => onCourse(all) && coursePlace(all).now < 0;
function courseRow(all) {
  const c = classDoc(all), { left, now } = coursePlace(all), mins = HOURS * 60 - left.reduce((a, b) => a + b, 0), days = c.by ? Math.round((local(c.by) - local(iso())) / 864e5) + 1 : 0, h = m => `${Math.round(m / 6) / 10} h`, part = COURSE[now];
  return `<div class="hours"><h2>${esc(c.name)}</h2>
  ${part ? `<p><b>${part.name}</b><br>Part ${now + 1} of ${COURSE.length}, ${h(left[now])} left in it.</p>` : '<p>That’s the whole course done.</p>'}
  ${bar([[mins, 'a']], HOURS * 60)}<p>${h(mins)} of ${HOURS} h${part && days > 0 && iso() >= START ? `. ${h((HOURS * 60 - mins) / days)} a day gets you there by ${short(c.by)}` : ''}.</p>
  <div class="three">${part ? button('hours', '+30 min', 'plain', 30) + button('hours', '+1 h', 'plain', 60) : ''}${button('unhours', 'Undo', 'quiet')}</div>
  ${part ? `<details><summary>I’m on another part</summary><div class="stack">${COURSE.map((p, i) => i !== now && left[i] ? button('part', p.name, 'plain', i) : '').join('')}</div></details>` : ''}</div>`;
}

/* The one game that goes with today ------------------------------------------ */

const SKILL_GAMES = { cons: ['rally', 'witness', 'contact', 'docket', 'steal', 'notes'], sim: ['sim', 'lawyer', 'shadow'], sight: ['sight'] };
const gameRuns = (all, act) => runs(all).filter(r => gameOf(r) === act);
function skillOf(day) { // the exam skill in a day's interpreting block. Mock exams and rest days have none.
  const tools = day.steps.flatMap(s => s.tools || []), [t] = tools;
  return !t || tools.some(t => ['timer', 'weakest'].includes(t.t) || ['mock', 'score'].includes(t.mode)) ? '' : t.skill || 'cons';
}
// On a class day it's your class that picks it. After the course it's the day's skill, and the game you've left longest.
function matchedGame(all, day) {
  const part = onCourse(all) && coursePlace(all).today, skill = skillOf(day), last = act => gameRuns(all, act).at(-1)?.day || '';
  if (part) return { act: part.act, line: part.why, head: 'After class' };
  if (day.small || day.course || !skill || dayState(all, day) !== 'full') return null;
  const won = SKILL_GAMES[skill].find(act => last(act) === iso()), act = won || [...SKILL_GAMES[skill]].sort((a, b) => last(a) < last(b) ? -1 : last(a) > last(b) ? 1 : 0)[0];
  return { act, line: `Only if you want more ${lower(PARTS[skill])} today.`, head: 'Ten minutes more' };
}
const playedToday = (all, act) => gameRuns(all, act).some(r => r.day === iso());

// A note you wrote in class comes back on the days you practise that skill. A different one each time, when you have several.
function classTip(all, day) {
  const skill = skillOf(day), notes = classNotes(all).filter(n => skill && (COURSE[n.part]?.skill === skill || n.focus === PARTS[skill]));
  const n = !day.course && notes[PLAN.days.indexOf(day) % notes.length];
  return n ? `<p class="note">From your class notes, ${short(n.day)}: ${esc(n.text)}</p>` : '';
}

// A court term the app already has goes back in your cards and gets hidden in the games, which a new word can't be.
const heldTerm = (en, es) => PLAN.sets.flatMap(s => s.terms.map((t, i) => ({ key: `${s.n}-${i}`, en: t[0], es: t[1] }))).find(t => cardMatchAll(t, [en], 'en') === true && (!es || cardMatchAll(t, [es], 'es') === true));

const courseActs = {
  part: i => Store.save('hours-' + Date.now(), { type: 'hours', day: iso(), min: 0, part: +i, at: Date.now() }),
  startcourse: () => Store.save('class', { type: 'class', name: 'My oral exam course', hours: HOURS, by: LASTCLASS, at: Date.now() }),
};

/* A class day: terms, class, one game ---------------------------------------- */

function classDayView(all, day, stepRow) {
  const game = matchedGame(all, day), played = game && playedToday(all, game.act);
  return `<ol class="steps">${stepRow(0)}</ol>
    ${hoursRow(all)}
    ${wordForm('A word that got past you in class?')}
    <ol class="steps"><li class="${played ? 'done' : ''}">${game ? `<button data-do="${game.act}"><b>${GAMES[game.act]}</b><i>${played ? 'Done' : '10 min'}</i><span>${game.line}</span></button>`
      : `<button data-do="tab" data-arg="games"><b>One game after class</b><i>10 min</i><span>Log your hours and the one that goes with today’s lesson shows up here.</span></button>`}</li></ol>
    <details><summary>More for today, if you want it</summary><ol class="steps">${day.steps.slice(1).map((s, i) => stepRow(i + 1)).join('')}</ol></details>`;
}
