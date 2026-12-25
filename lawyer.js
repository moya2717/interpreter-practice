// The runaway lawyer: a game for simultaneous. The lawyer talks, you interpret right behind, then you mark what you dropped.
// It never listens to you, because an iPhone may stop a recording once the microphone opens. The marks are yours.
const LEVELS = ['strolling', 'walking fast', 'jogging', 'running', 'sprinting', 'down the stairs', 'into a taxi'];
const SIZES = [[1, 1], [1, 2], [2, 2], [2, 3], [3, 3], [3, 4], [4, 4]]; // how many terms each line of a stretch carries, level by level
const STRETCHES = 3; // per level
const LINES = SPEECHES.lines.map(([text, from, to, sec], id) => ({ id, text, from, to, sec, keys: [...text.matchAll(/\{([\d-]+):/g)].map(m => m[1]) }));
const USUAL = LINES.reduce((n, l) => n + l.text.split(' ').length, 0) / LINES.reduce((n, l) => n + l.sec, 0) * 60; // words a minute, as recorded

const Lawyer = {
  sound: null, state: '',
  async load() {
    if (this.sound || this.state === 'loading') return;
    this.state = 'loading';
    try { const file = await fetch(SPEECHES.file); if (!file.ok) throw file.status; this.sound = await file.arrayBuffer(); this.state = 'ready'; } catch { this.state = 'failed'; }
    if (S.run?.phase === 'intro' || S.run?.phase === 'ready') draw();
  },
  // The lines of a stretch go out as one sound, so the phone has no gap to stop in.
  play(lines, pace, more) { Voice.start(new Blob(lines.map(l => this.sound.slice(l.from, l.to)), { type: 'audio/mpeg' }), pace / USUAL, more); },
};

const levelOf = n => 1 + Math.floor(n / STRETCHES);
const levelName = level => LEVELS[Math.min(level, LEVELS.length) - 1];
const paceOf = n => Math.min(190, 100 + n * 3); // starts slow, and passes 120 words a minute in level 3
const midnight = () => new Date().setHours(0, 0, 0, 0);

// Picks what the lawyer says next. The first stretch is always easy. After that, each one brings back a term you owe, if there is one.
function deal(r) {
  const all = docs(), h = termHistory(all), owe = owed(all, midnight()), today = droppedSince(all, midnight()), heard = S.heard || [];
  const back = r.at > r.from && shuffle(owe.filter(k => !r.kept.includes(k)))[0], lines = [];
  for (const size of SIZES[Math.min(levelOf(r.at), SIZES.length) - 1]) {
    const free = LINES.filter(l => !l.keys.some(k => lines.some(x => x.keys.includes(k)))), gap = l => Math.abs(l.keys.length - size);
    const worth = l => l.keys.reduce((n, k) => n + (owe.includes(k) ? 2 : 0) + (h[k] ? 1 : 0) - (today.includes(k) ? 4 : 0), 0) / size - 3 * (heard.indexOf(l.id) + 1) / LINES.length - (heard.includes(l.id) ? 1 : 0);
    const comeback = back && !lines.length && shuffle(free.filter(l => l.keys.includes(back))).sort((a, b) => gap(a) - gap(b))[0];
    lines.push(comeback || shuffle(free.filter(l => !gap(l))).sort((a, b) => worth(b) - worth(a))[0]);
  }
  S.heard = [...heard.filter(id => !lines.some(l => l.id === id)), ...lines.map(l => l.id)];
  return lines.map(l => l.id);
}

function beginRound() {
  const level = Math.min(S.lawyerLevel || 1, bestRound(docs()).level), from = (level - 1) * STRETCHES;
  S.run = { day: iso(), i: null, kind: 'lawyer', sec: 0, results: [], marks: {}, from, at: from, row: 0, kept: [], before: bestRound(docs()).row };
  nextStretch();
}
function nextStretch() { S.run.lines = deal(S.run); talk(); }
function talk() {
  const r = S.run; if (!Lawyer.sound) { r.phase = 'ready'; go({}); return Lawyer.load(); }
  r.phase = 'talk'; go({});
  Lawyer.play(stretch(r), paceOf(r.at), {
    ended() { if (S.run === r && r.phase === 'talk') { r.phase = 'marks'; go({}); } },
    otherwise() { if (S.run !== r) return; r.phase = 'ready'; go({}); say('The sound didn’t start. Tap to try again.'); },
  });
}
const stretch = r => r.lines.map(id => LINES[id]);
const termsIn = r => stretch(r).flatMap(l => l.keys);
const term = key => { const [n, i] = key.split('-'), [en, es] = PLAN.sets[n - 1].terms[i]; return { key, en, es }; };

function keepUp() {
  const r = S.run, keys = termsIn(r), kept = keys.filter(k => !(k in r.marks));
  r.kept = [...new Set([...r.kept, ...kept])].filter(k => !(k in r.marks)); r.row += kept.length;
  if (kept.length < keys.length) return endRound();
  r.at++; nextStretch();
}
function endRound() {
  const r = S.run; Voice.hush();
  r.results = [{ t: 'lawyer', row: r.row, level: levelOf(r.at), kept: r.kept, dropped: Object.keys(r.marks) }];
  finishStep();
}

/* Screens ------------------------------------------------------------------ */

const runner = pace => `<svg class="runner ${pace ? 'go' : ''}" style="--beat:${(48 / (pace || 100)).toFixed(2)}s" viewBox="0 0 240 170" aria-hidden="true">
  <path class="ground" d="M6 160H234"/>
  <g class="papers"><path d="M44 62l18-5 5 20-18 5z"/><path d="M20 92l17 4-5 20-17-4z"/><path d="M52 106l18-3 3 20-18 3z"/></g>
  <g class="body"><path class="limb back swing" d="M118 62L98 82L80 74"/><path class="limb back step" d="M112 104L94 124L70 120"/>
    <path class="limb step two" d="M112 104L136 120L132 150"/><path class="coat" d="M124 50L112 104"/>
    <path class="tie" d="M132 54L116 62L102 58"/><circle class="head" cx="138" cy="30" r="17"/><path class="hair" d="M124 22a17 17 0 0 1 28-2"/>
    <g class="swing two"><path class="limb" d="M124 62L144 80L166 72"/><path class="case" d="M156 74h34v24h-34zM166 74v-6h14v6"/></g></g></svg>`;

function lawyerView(r) {
  const best = bestRound(docs());
  if (r.phase === 'intro') {
    const back = owed(docs(), midnight()).map(term), more = back.length - 4, level = Math.min(S.lawyerLevel || 1, best.level);
    return `${runner()}<h1>Runaway lawyer</h1><p>The lawyer talks and won’t wait for you. Interpret into Spanish aloud, right behind, then tap any term you dropped. The first one you drop ends the round.</p>
    <p class="note">${best.row ? `Your best is ${best.row} in a row. ${best.level > 1 ? `You’ve reached level ${best.level}.` : `Level 2 starts after ${plural(STRETCHES, 'stretch', 'stretches')}.`}` : 'It starts slow, with easy terms. Then it gets faster, and the terms get harder and closer together.'}</p>
    ${back.length ? `<p>Coming back for you: ${back.slice(0, 4).map(t => `<b>${esc(t.en)}</b>`).join(', ')}${more > 0 ? ` and ${more} more` : ''}.</p>` : ''}
    ${best.level > 1 ? `<h3>Start at level</h3>${choices('lawyerlevel', Array.from({ length: Math.min(best.level, LEVELS.length) }, (_, i) => [i + 1, i + 1]), level)}` : ''}
    <div class="foot"><p>Headphones make it easier to hear the lawyer over yourself.</p>${Lawyer.sound ? button('chase', 'Start the round', 'main') : Lawyer.state === 'failed' ? `<p>The speeches didn’t download. Check your signal.</p>${button('speeches', 'Try again', 'main')}` : '<p role="status">Getting the speeches. It’s 3.5 MB, and only this once.</p>'}</div>`;
  }
  const level = levelOf(r.at), pace = paceOf(r.at);
  const top = `<p class="count">Level ${level}, ${levelName(level)}. About ${pace} words a minute.</p>`;
  if (r.phase === 'talk') return `${top}<div class="card">${runner(pace)}<p class="big">Interpret into Spanish, right behind.</p></div>
    <div class="foot"><p>${r.row ? `${r.row} in a row so far${best.row >= r.row ? `, and your best is ${best.row}` : ', your best yet'}.` : 'Keep talking until the lawyer stops.'}</p>${button('talk', 'No sound? Play it again', 'quiet')}</div>`;
  if (r.phase === 'ready') return `${top}<div class="card">${runner()}<p class="big">The lawyer stopped to breathe.</p></div>
    <div class="foot">${button('talk', Lawyer.state === 'loading' ? 'Getting the speeches…' : 'Play this stretch', 'main')}</div>`;
  if (r.phase === 'marks') {
    const lost = Object.keys(r.marks).length, next = levelOf(r.at + 1);
    return `${top}<h1>Did you drop any?</h1><p>Tap each term you left out or changed. Another right version counts.</p>
    <div class="terms">${termsIn(r).map(term).map(t => `<button data-do="dropped" data-arg="${t.key}" aria-pressed="${t.key in r.marks}"><b>${esc(t.en)}</b><span lang="es">${esc(t.es)}</span></button>`).join('')}</div>
    <div class="foot">${button('keepup', lost ? `I dropped ${lost === 1 ? 'one' : lost}, end the round` : next > level ? `Kept them all, on to level ${next}` : 'Kept them all, keep going', lost ? 'plain main lost' : 'main')}</div>`;
  }
  const dropped = Object.keys(r.marks).map(term), line = stretch(r).find(l => l.keys.some(k => k in r.marks));
  return `<h1>${r.row > r.before ? `New best: ${r.row} in a row.` : r.row ? `You kept ${r.row} in a row.` : 'The lawyer got a head start.'}</h1>
  <p>You were at level ${level}, ${levelName(level)}, at about ${pace} words a minute.${r.row > r.before ? r.before ? ` Your best was ${r.before}.` : '' : r.before ? ` Your best is ${r.before}.` : ' The first stretch is the easiest place to try again.'}</p>
  ${dropped.length ? `<ul class="six">${dropped.map(t => `<li><b>${esc(t.en)}</b><span lang="es">${esc(t.es)}</span>${button('say', 'Hear it', 'small', t.es)}</li>`).join('')}</ul>
  <p class="after">From tomorrow the lawyer brings ${dropped.length === 1 ? 'it' : 'them'} back, and so do your cards.</p>` : ''}
  ${line ? `<p class="line">${line.text.split(/(\{[^}]*\})/).map(s => { const m = s.match(/^\{([\d-]+):(.*)\}$/); return m ? `<b class="${m[1] in r.marks ? 'lost' : ''}">${esc(m[2])}</b>` : esc(s); }).join('')}</p>${Lawyer.sound ? button('slower', 'Hear it slowly', 'small', line.id) : ''}` : ''}
  <div class="foot"><p class="count">Counted from your own marks. It isn’t an exam score.</p><div class="two">${button('leave', 'Finish', 'plain')}${button('chase', 'Go again', 'main')}</div></div>`;
}

function lawyerCard(all) {
  const best = bestRound(all).row, back = owed(all, midnight()).length;
  return `<button class="chase" data-do="lawyer"><b>Runaway lawyer</b><span>${best ? `Your best is ${best} in a row.` : 'A game for simultaneous. Can you keep up?'}${back ? ` ${plural(back, 'missed term')} to win back.` : ''}</span>${runner()}</button>`;
}

function lawyerStats(all) {
  const rounds = lawyerRounds(all), best = bestRound(all);
  return rounds.length ? `<h2>Runaway lawyer</h2><p><b class="fig">${best.row}</b> terms in a row is your best, in ${plural(rounds.length, 'round')}.</p>
  <ul class="rows">${rounds.slice(-7).map(r => `<li><b>${short(r.day)}</b><span>Level ${r.level}</span>${bar([[r.row, 'a']], best.row || 1)}<i>${r.row} in a row</i></li>`).join('')}</ul>` : '';
}

const lawyerActs = {
  lawyer() { go({ run: { day: iso(), i: null, kind: 'lawyer', phase: 'intro', sec: 0, results: [], marks: {} } }); Lawyer.load(); },
  speeches() { Lawyer.load(); draw(); }, lawyerlevel(n) { S.lawyerLevel = +n; keep(); draw(); },
  chase: beginRound, talk, keepup: keepUp,
  dropped(key) { const m = S.run.marks; key in m ? delete m[key] : m[key] = 0; keep(); draw(); },
  slower: (id, el) => Lawyer.play([LINES[id]], 90, { begun: () => (Voice.lit = el).classList.add('speaking'), otherwise: () => say('The sound didn’t start. Try once more.') }),
};
