// Shadowing: a warm-up where you repeat the speaker word for word, in the same language, a second or two behind. Later rounds add a second job, on paper.
// Nobody times or hears you here, because the phone can't follow someone who talks over a recording. You say how it went, and the app never calls that a measurement.
const JOBS = [
  { kinds: '', name: 'Only repeat', how: 'Say every word you hear, in the same language, a second or two behind. Don’t wait for the end of the sentence.' },
  { kinds: 'n', name: 'Write the numbers', add: 'add a second job, writing down the numbers', how: 'Keep repeating, and write down every number, date and time you hear. You need paper and a pen.', what: 'number, date and time' },
  { kinds: 'np', name: 'Numbers and names', add: 'write down the names too', how: 'Keep repeating, and write down every number, date, time, name and place. You need paper and a pen.', what: 'number, date, time, name and place' },
];
const TONGUES = { en: 'English', es: 'Spanish' }, CLOSE = [1, 2], WORTH = 3; // how far behind to stay, in seconds, and the fewest things to write that make a second job
const isShadow = r => r.now?.t === 'shadow', shadowRuns = all => runs(all).filter(r => r.t === 'shadow');
for (const s of Object.values(SPANISH)) s.tape = tape(s.file);

// Each court speech in halves of about a minute and a quarter. The Spanish side is our own version, so shadowing it warms you up for the same case in Simultaneous.
const HALVES = COURT.parts.flatMap(p => { const middle = Math.ceil(p.lines.length / 2), all = p.lines.map((_, i) => i); return [all.slice(0, middle), all.slice(middle)].map((lines, half) => ({ id: `${p.id}/${half}`, part: p, lines })); });
const halfOf = id => HALVES.find(h => h.id === id);
const echo = (half, i, lang) => lang === 'en' ? numbered(half.part.lines[i][1]) : answerParts(half.part.answers[i]).map(p => ({ ...p, kind: p.versions && details(half.part.id, i)[p.k].kind }));
// What belongs on your paper, each with the words around it. “Today” or a “first” that only opens a list isn't a number worth writing.
const DATED = /^(january|february|march|april|may|june|july|august|september|october|november|december|(mon|tues|wednes|thurs|fri|satur|sun)days?|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|lunes|martes|miercoles|jueves|viernes|sabado|domingo|midnight|noon|medianoche|mediodia)$/, LISTING = /^(first|second|third)$/i;
const writable = (p, lang) => p.kind !== 'n' || !LISTING.test(p.text) && tokens(p.text, lang).some(t => /\d/.test(t) || DATED.test(t));
const NEAR = 2; // words on each side
const toWrite = ({ half: id, lang, job }) => { const half = halfOf(id); return half.lines.flatMap(i => { const parts = echo(half, i, lang), join = ps => ps.map(p => p.text).join('');
  return parts.map((p, n) => p.kind && JOBS[job].kinds.includes(p.kind) && writable(p, lang) && { text: p.text, before: join(parts.slice(0, n)).split(/(?<=\s)/).slice(-NEAR).join(''), after: join(parts.slice(n + 1)).split(/(?=\s)/).slice(0, NEAR).join('') }).filter(Boolean); }); };
const shadowTape = r => r.lang === 'en' ? Court : SPANISH[halfOf(r.half).part.id].tape;

// The half you've shadowed least in this language comes next, with enough to write when there's a second job.
function dealHalf(lang, job, not) {
  const times = h => shadowRuns(docs()).filter(r => r.half === h.id && r.lang === lang).length + (h.id === not ? 1 : 0);
  return shuffle(HALVES.filter(h => !job || toWrite({ half: h.id, lang, job }).length >= WORTH)).sort((a, b) => times(a) - times(b))[0].id;
}
function openShadow(change = {}) { // the language changes from one round to the next, and the rest stays as you left it
  const last = shadowRuns(docs()).at(-1), set = { lang: last?.lang === 'en' ? 'es' : 'en', job: last?.job || 0, pace: last?.pace || 100, ...change };
  openGame('Shadowing', { t: 'shadow' }, { now: { t: 'shadow' }, phase: 'setup', ...set, half: set.half || dealHalf(set.lang, set.job, last?.half), missed: [] });
  shadowTape(S.run).load();
}
function setShadow(change) { const r = Object.assign(S.run, change); r.half = dealHalf(r.lang, r.job, r.half); shadowTape(r).load(); keep(); draw(); }

const soundsOf = r => { const half = halfOf(r.half), cuts = r.lang === 'en' ? half.part.cuts : SPANISH[half.part.id].cuts; return half.lines.map(i => cuts[i]); };
function shadowScore(r) { // how long the recording is, and how much faster or slower it has to play
  const half = halfOf(r.half), length = soundsOf(r).reduce((n, c) => n + secs(c), 0), words = half.lines.reduce((n, i) => n + echo(half, i, r.lang).map(p => p.text).join('').split(' ').length, 0);
  return { length, rate: r.pace / (words / length * 60) };
}
function startShadow() {
  const r = S.run; Awake.hold(); r.phase = 'talk'; r.missed = []; go({});
  shadowTape(r).play(soundsOf(r), shadowScore(r).rate, {
    ended() { if (S.run === r && r.phase === 'talk') { Awake.let(); r.phase = 'check'; go({}); } },
    otherwise() { if (S.run === r) { r.phase = 'setup'; go({}); say('The sound didn’t start. Tap to try again.'); } },
  });
}
function shadowBeat() {
  const r = S.run; if (!r || !isShadow(r) || r.phase !== 'talk') return; const { length, rate } = shadowScore(r), t = Voice.player.currentTime;
  $('[data-bar]').style.width = Math.min(100, t / length * 100) + '%'; $('[data-left]').textContent = `${clock(Math.max(0, (length - t) / rate))} left`;
}
function shadowDone(felt) {
  const r = S.run, of = toWrite(r).length;
  finishTool({ t: 'shadow', skill: 'sim', half: r.half, lang: r.lang, job: r.job, pace: r.pace, of, wrote: of - r.missed.length, felt });
}

// What comes next, from what you said: a second job once repeating is easy, then more speed. One thing changes at a time.
const FELT = { whole: 'I kept up the whole way', some: 'I dropped a few words', lost: 'I lost the speaker' };
function shadowNext(x) {
  const at = PACES.indexOf(x.pace), wrote = !x.of || x.wrote / x.of >= .8, slower = { pace: PACES[Math.max(0, at - 1)], half: x.half, lang: x.lang };
  if (x.felt === 'lost') return at ? [slower, `Try the same one at ${slower.pace}. Slower and complete beats fast with holes.`] : x.job ? [{ ...slower, job: 0 }, 'Do the same one again, and only repeat. Put the pen down for now.'] : [slower, 'Do the same one once more. It gets easier the second time.'];
  if (x.felt === 'some' || !wrote) return [{}, wrote ? 'Same speed and same job, in the other language.' : 'Same job once more, in the other language. A digit and one letter are enough on paper, so your voice never stops.'];
  if (x.job + 1 < JOBS.length) return [{ job: x.job + 1 }, `That’s steady, so ${JOBS[x.job + 1].add}.`];
  return at + 1 < PACES.length ? [{ pace: PACES[at + 1] }, `Both jobs hold, so go up to ${PACES[at + 1]} words a minute.`] : [{}, 'That’s the fastest one with both jobs. Go to Simultaneous while you’re warm.'];
}

/* Screens ------------------------------------------------------------------ */

const ECHO = '<svg viewBox="0 0 120 120" aria-hidden="true"><path class="arc solid" d="M12 46q12-26 24 0t24 0 24 0 24 0"/><path class="arc solid late" d="M12 78q12-26 24 0t24 0 24 0 24 0" transform="translate(6)"/></svg>';
const shadowScene = (r, moving) => booth({ pace: r.pace, lag: 1.5, range: CLOSE, moving });
function shadowView(r) {
  const half = halfOf(r.half), job = JOBS[r.job], sound = shadowTape(r), top = `<p class="count">${esc(half.part.case)}, ${esc(lower(half.part.part))}. In ${TONGUES[r.lang]}, ${r.pace} words a minute.</p>`;
  if (r.phase === 'talk') return `${top}<div class="bar"><i class="a" data-bar style="width:0"></i></div><p class="count" data-left></p>
    <div class="card court">${shadowScene(r)}<div><p class="big">Repeat it in ${TONGUES[r.lang]}, right behind.</p>${job.what ? `<p>And write down every ${job.what}.</p>` : ''}</div></div>
    <div class="foot">${button('shadowstart', 'Start over', 'quiet')}</div>`;
  if (r.phase === 'check') { const list = toWrite(r);
    return `${list.length ? `<h1>Look at your paper.</h1><p>Tap each one that’s missing or wrong.</p><div class="jots">${list.map((t, k) => `<button lang="${r.lang}" data-do="shadowmiss" data-arg="${k}" aria-pressed="${r.missed.includes(k)}">${esc(t.before)}<b>${esc(t.text)}</b>${esc(t.after)}</button>`).join('')}</div><h2>And the repeating?</h2>` : '<h1>How did the repeating go?</h1>'}
    <details><summary>Read what was said</summary>${half.lines.map(i => `<p lang="${r.lang}">${esc(echo(half, i, r.lang).map(p => p.text).join(''))}</p>`).join('')}</details>
    <div class="stack">${Object.entries(FELT).map(([k, l]) => button('shadowdone', l, 'plain', k)).join('')}</div>`; }
  return `${top}<h1>Shadowing</h1>${shadowScene(r)}${r.phase === 'ready' ? '<p class="note">The speech stopped, so this round starts over.</p>' : ''}
    <p>${job.how}</p><h3>Your job</h3>${choices('shadowjob', JOBS.map((j, n) => [n, j.name]), r.job)}
    <h3>Language</h3>${choices('shadowlang', Object.entries(TONGUES), r.lang)}
    <h3>Speed, in words a minute</h3>${choices('shadowpace', PACES.map(p => [p, p]), r.pace)}
    <div class="foot"><p>${sound.state === 'failed' ? 'The voice didn’t download. Check your signal.' : `${clock(shadowScore(r).length / shadowScore(r).rate)} long. The microphone stays off, so headphones work well here.`}</p>${sound.sound ? button('shadowstart', 'Start', 'main') : sound.state === 'failed' ? button('shadowload', 'Try again', 'main') : '<p role="status">Getting the voice…</p>'}</div>`;
}
function shadowEnd(x) {
  const [change, why] = shadowNext(x), half = halfOf(x.half);
  return `${shadowScene(x, true)}<h1>${{ whole: 'You kept up the whole way.', some: 'A few words got away.', lost: 'The speaker got away.' }[x.felt]}</h1>
  ${x.of ? `<p class="outcome"><b class="fig">${x.wrote}</b> of ${x.of} on your paper</p>${bar([[x.wrote, 'a']], x.of)}` : ''}
  <h3>Next</h3><p>${why}</p>
  <div class="foot"><p class="count">From your own word. Nothing here was timed or heard.</p>${button('shadowagain', 'Next round', 'main', JSON.stringify(change))}<div class="two">${button('leave', 'Finish', 'plain')}${button('shadowsim', 'Interpret this case', 'plain', half.part.case)}</div></div>`;
}
const shadowActs = {
  shadow: () => openShadow(), shadowagain: change => openShadow(JSON.parse(change)), shadowstart: startShadow, shadowload() { shadowTape(S.run).load(); draw(); }, shadowdone: shadowDone,
  shadowjob: n => setShadow({ job: +n }), shadowlang: lang => setShadow({ lang }), shadowpace(n) { S.run.pace = +n; keep(); draw(); },
  shadowmiss(k, el) { toggle(S.run.missed, +k, el); }, shadowsim(name) { S.sim = { ...simSet(), case: name }; simActs.sim(); },
};
