// Interpreting both ways in a story: you hear a line, interpret it, mark what you lost, and see how the other side takes it.
// In a Butterfly trial nobody reacts: the court believes what you said, and the first key detail you lose turns the verdict.
// First contact works this way. The lines and marks are the same as in the witness scripts, so what you lose counts there too.
const SHOWS = {
  contact: { name: 'First contact', ...CONTACT, tape: tape(CONTACT.file), meter: 'Trust', start: 5, full: 10, next: 'Meet others', open: 'Let them in', trial: true, size: '4 MB', act: 'See how they take it',
    how: 'You hear both sides through your translator, and they only hear you. Carry a whole line and trust grows. Lose or change something, even an insult, and it drops.',
    ends: [[1, 'The treaty is signed.'], [.8, 'They shake hands, or whatever those are.'], [.5, 'The peace holds, for now.'], [.05, 'They leave politely. Nobody signs.'], [0, 'The talks broke off.']], secrets: 'What they weren’t saying' },
  witness: { name: 'Mock witness', ...WITNESS, tape: tape(WITNESS.file), meter: 'Jury', start: 6, full: 12, next: 'Next witness', open: 'Begin', size: '1.7 MB', act: 'See how the jury takes it',
    how: 'The jury hears only you. Carry a whole line and one more juror follows the story. Lose or change something, and jurors drift away. Keep every “I think”, every stumble and every change of story, because that’s what they judge. Twice, the other lawyer objects to a rendition, and may be bluffing.',
    ends: [[1, 'All twelve heard the real story.'], [.7, 'Most of the jury kept up.'], [.4, 'Half the jury is guessing.'], [.05, 'The jury asks to hear it all again.'], [0, 'The judge calls a break.']], secrets: 'Did you notice?' },
};
// A case from your books plays as a mock witness, with the phone's own voice.
SHOWS.book = { ...SHOWS.witness, name: 'From your books', get scenes() { return Cases.scenes; }, tape: { load() {} }, next: 'Next case', how: 'The jury hears only you. Carry a whole line and one more juror follows the story. Lose or change something, and jurors drift away.' };
const SCENES = [...SHOWS.contact.scenes, ...SHOWS.witness.scenes], inCourt = scene => scene.kind !== 'contact', stage = scene => inCourt(scene) ? 'witness' : 'contact';
const hearer = r => lineOf(r.now.n, r.lines[r.at]).who === 'Q' ? 'A' : 'Q'; // the side that you're interpreting for
const sceneOf = r => r.now?.mode === 'scene' && [...SCENES, ...Cases.scenes].find(s => s.id === r.now.n);
function sideOf(scene, who) {
  const [name, hides, hint, pitch] = scene.sides[who], them = `${inCourt(scene) ? '' : 'The '}${name}`;
  return { them, listener: inCourt(scene) ? 'The jury' : them, hides, ...(!inCourt(scene) && ALIENS[name] || { hint, pitch: +pitch, glad: JURY, draw: () => cast(name) }) };
}
const JURY = ['Twelve heads nod at the same time.', 'One juror stops writing, just to listen to you.', 'The jury leans in.', 'Even the bailiff is following the story.'];

const hasRace = (scene, race) => Object.values(scene.sides).some(([name]) => name === race);
// Up next: the race that trains what you lose most, then the first you haven't met, from easy to hard, then the one you've met least.
function nextRace() {
  const plays = scenePlays(docs(), 'contact').map(p => scriptOf(p.n)), weak = weakKind(docs())?.kind, due = ([name, a]) => plays.filter(s => hasRace(s, name)).length - 1.5 * (a.kind === weak); return Object.entries(ALIENS).sort((a, b) => due(a) - due(b))[0][0];
}
function racePick() {
  const talks = scenePlays(docs(), 'contact').filter(p => !p.trial), next = nextRace(), won = name => { const own = talks.filter(p => hasRace(scriptOf(p.n), name)); return own.length ? `${outcomes(own).peace} of ${plural(own.length, 'talk')} ended in peace` : ''; };
  return pickView('First contact', 'Two sides, two languages, and only you in between. Pick any race.', button('race', `Meet the ${next}`, 'main', next), Object.entries(ALIENS).map(([name, a]) => pickCard({ act: 'race', arg: name, art: face(a.draw()), color: a.color, dark: a.dark, level: a.level, name: `The ${name}`, line: a.about, note: won(name), next: name === next })));
}
const FALL = { easy: () => 1, medium: lost => lost > 2 ? 2 : 1, hard: lost => lost > 2 ? 3 : 2 }; // how far trust falls for the details you lose: a touchy race takes it worse
const fall = (r, lost) => FALL[ALIENS[r.race]?.level || 'medium'](lost);

// The least played scene comes next, never the same aliens twice in a row, and sooner if its aliens train what you lose most.
function nextScene(kind, race) {
  const plays = scenePlays(docs(), kind), last = scriptOf(plays.at(-1)?.n), times = s => plays.filter(p => p.n === s.id && !p.trial === !S.trial).length;
  const met = s => last && Object.values(s.sides).some(([a]) => Object.values(last.sides).some(([b]) => a === b)) ? .5 : 0;
  const weak = weakKind(docs())?.kind, helps = s => Object.values(s.sides).some(([a]) => ALIENS[a]?.kind === weak) ? -.75 : 0;
  const pull = pulling();
  return shuffle(SHOWS[kind].scenes.filter(s => (!race || hasRace(s, race)) && s.id !== S.run?.now?.n && s !== last)).sort((a, b) => times(a) + met(a) + helps(a) - pull(a.id) - times(b) - met(b) - helps(b) + pull(b.id))[0] || SHOWS[kind].scenes.find(s => !race || hasRace(s, race)); // the only one you have can come up again
}
function openScene(kind, id = nextScene(kind).id, race) {
  const show = SHOWS[kind], tool = { t: 'script', n: id, mode: 'scene', pick: 'scene' };
  openGame(show.name, tool, { ...openTool(tool), phase: 'meet', race, level: show.start, trial: !!show.trial && !!S.trial, doubts: dealDoubts(scriptOf(id)), calls: [] });
  show.tape.load();
}

// The court terms in the lines you interpreted. One you lost counts as a missed card, so it comes back in your daily practice.
function courtWords(n, missed) {
  const all = Object.entries(missed).flatMap(([i, lost]) => details(n, i).map((d, k) => ({ key: d.term, lost: lost.includes(k) }))).filter(t => t.key), dropped = [...new Set(all.filter(t => t.lost).map(t => t.key))];
  return { kept: [...new Set(all.map(t => t.key))].filter(key => !dropped.includes(key)), dropped };
}
const lostCards = ({ dropped }) => Object.fromEntries(dropped.map(key => [key, 0]));

const lostIn = (r, i) => r.missed[i] || [];
function takeIt() { // after your marks: the other side reacts, and the meter moves
  const r = S.run, show = SHOWS[sceneOf(r).kind];
  if (r.trial) return onRecord();
  const gone = lostIn(r, r.lines[r.at]).length, lost = gone + (r.addedHere ? 1 : 0), mood = marked(r, lost ? 0 : (r.streak || 0) + 1, gone);
  r.missed[r.lines[r.at]] ||= []; r.was = r.level; r.sawTrust = trustOf(r); if (!lost) r.waited = 0; r.level = Math.max(0, Math.min(show.full, r.level + (!lost ? 1 : -fall(r, lost))));
  r.phase = 'react'; const pitch = reaction(r, mood); Voice.hush(); go({}); talkBack(pitch);
}
const JURORS = { 'Juror 1': 0, 'Juror 3': 2, 'Juror 4': 3, 'Juror 8': 7 }; // the ones who speak, and their seats
function reaction(r, mood) { // says who speaks and what, and gives back how deep their voice is
  const scene = sceneOf(r), side = hearer(r); if (!inCourt(scene)) { answerBack(r, scene.sides[side][0], mood, side === 'A' ? 'es' : 'en'); return sideOf(scene, side).pitch; }
  answerBack(r, shuffle(Object.keys(JURORS)).sort((a, b) => /miss|bad/.test(mood) ? 0 : (JURORS[a] >= r.level) - (JURORS[b] >= r.level))[0], mood); return 1; // a good word comes from someone who follows you
}
const turnOf = (scene, i, lost) => (scene.branches || []).findIndex(b => b.at === i && lost.includes(b.k));
function onRecord() { // the trial goes on from whatever you said, and nobody warns you
  const r = S.run, i = r.lines[r.at], b = turnOf(sceneOf(r), i, r.missed[i] ||= []);
  if (r.turned == null && b >= 0) { r.turned = b; r.lines.splice(r.at + 1, 0, 'b' + b); }
  sceneOn();
}
function sceneOn() {
  const r = S.run; if (r.level && doubtNow(r)) { r.phase = 'objection'; r.fx = ''; answerBack(r, rivalCounsel(sceneOf(r)), 'objection'); go({}); return talkBack(); }
  if ((r.level || r.trial) && r.at + 1 < r.lines.length) return nextLine();
  r.added += r.addedHere ? 1 : 0; Recorder.clear();
  const words = courtWords(r.now.n, r.missed); r.marks = lostCards(words);
  finishTool({ t: 'script', n: r.now.n, mode: 'scene', pick: 'scene', lines: r.missed, added: r.added, repeats: r.repeats, ...(r.trial ? { trial: true, turned: r.turned ?? undefined } : { level: r.level, restless: r.restless }), ...(r.calls?.length ? { calls: r.calls } : {}), ...words });
}

/* Screens ------------------------------------------------------------------ */

const meter = (show, level, was = level) => `<div class="meter" role="img" aria-label="${show.meter}: ${level} of ${show.full}"><b>${show.meter}</b>${Array.from({ length: show.full }, (_, i) => `<i class="${i < level ? 'lit' : ''} ${(i < level) !== (i < was) ? 'new' : ''}" style="--i:${i}"></i>`).join('')}</div>`;
const MISHEARD = {
  n: who => `${who} heard a different number, date or time.`, p: who => `${who} didn’t catch who or where.`, h: who => `It reached ${lower(who)} more certain, or less, than it was said.`,
  l: who => `A legal word went missing, and ${lower(who)} didn’t notice.`, m: who => `A piece of the story never reached ${lower(who)}.`, t: who => `${who} got the words, but not the tone.`,
};

function sceneView(r) {
  const scene = sceneOf(r), show = SHOWS[scene.kind], i = r.lines[r.at], { who } = lineOf(scene.id, i), from = who === 'Q' ? 'en' : 'es', side = sideOf(scene, who), other = sideOf(scene, hearer(r));
  if (r.phase === 'meet') {
    const [a, q] = [sideOf(scene, 'A'), sideOf(scene, 'Q')], card = (s, lang) => `<div>${face(lang === 'es' ? s.draw() : facing(s.draw()))}<b>${esc(s.them)}</b><span class="${lang}">${lang === 'es' ? 'In Spanish' : 'In English'}</span><p>${esc(s.hint)}</p></div>`, ready = show.tape.sound || show.tape.state === 'failed' || scene.kind === 'book';
    return `<p class="count">${esc(scene.place)}</p><h1>${esc(scene.title)}</h1><div class="space sides ${stage(scene)}">${card(a, 'es')}${card(q, 'en')}</div>
    ${show.trial ? choices('trial', [['', 'Talks'], ['1', 'Butterfly trial']], r.trial ? '1' : '') : ''}
    ${r.race && !r.trial ? `<p class="note">${{ easy: `The ${r.race} forgive easily, so trust falls slowly.`, medium: `The ${r.race} are patient, up to a point.`, hard: `The ${r.race} take offense quickly, so trust falls faster.` }[ALIENS[r.race].level]}</p>` : ''}
    <p>${r.trial ? 'The harder one. The court believes whatever you say, and nobody warns you when something is lost. One word can turn the verdict. As on the exam, you get two repeats in all.' : show.how}</p>
    ${scene.kind === 'book' ? `<p class="note">${caseNote(scene)} Your phone’s own voice reads it, so turn silent mode off.</p>` : `<p class="note">You’ll practise consecutive, both ways, with ${termsIn(scene.id).filter(key => !/^trap/.test(key)).slice(0, 4).map(term).map(t => `<b>${esc(t.en)}</b>`).join(', ')} and more.</p>`}
    <div class="foot">${show.tape.state === 'failed' ? '<p>The voices didn’t download, so your phone’s own voice will read. It needs silent mode off.</p>' : ''}${ready ? `<div class="two">${button(scene.kind, show.next, 'plain')}${button('begin', r.trial ? 'Open the trial' : show.open, 'main')}</div>` : `<p role="status">Getting their voices. It’s ${show.size}, and only this once.</p>`}</div>`;
  }
  const top = `<p class="count">Line ${r.at + 1}${r.trial ? '' : ` of ${r.lines.length}`}. ${esc(side.them)}, in ${from === 'en' ? 'English' : 'Spanish'}.</p>`;
  if (r.phase === 'hear') return `${top}${inCourt(scene) ? onPage(r) : ''}<div class="card hear space ${stage(scene)}">
      ${button('play', `${meetingScene(r)}<span>${!r.heard ? 'Play the line' : !r.trial ? 'Play it again' : r.repeats < 2 ? `Repeat, ${2 - r.repeats} left` : 'No repeats left'}</span>`, `play who ${from}`, r.heard && r.trial && r.repeats >= 2 ? 'no' : '')}
      <p class="big">Interpret it into ${from === 'en' ? 'Spanish' : 'English'} for ${other.listener.replace(/^The /, 'the ')}.</p>
      ${answerTools(r)}
    </div><div class="foot">${hearing(r) ? '' : button('reveal', 'Show the answer', r.heard && !byVoice() ? 'main' : 'plain')}</div>${inCourt(scene) ? '' : onPage(r)}`;
  if (r.phase === 'objection') return objectionView(r, show);
  if (r.phase === 'ruling') return rulingView(r, show);
  // How it went over
  const lost = lostIn(r, i), turns = scene.turns[i] || {}, kinds = details(scene.id, i), told = lost.filter(k => turns[k]), them = other.listener;
  const news = lost.length ? (told.length ? told.map(k => turns[k]) : [MISHEARD[kinds[lost[0]].kind](them)]).slice(0, 2) : r.addedHere ? [`${them} answer${inCourt(scene) ? 's' : ''} something nobody said.`] : [other.glad[r.at % other.glad.length]];
  const last = r.level ? r.at + 1 === r.lines.length && !doubtNow(r) : true, up = r.level - r.was;
  return `${top}${inCourt(scene) ? pulse(r) : ''}<div class="card space ${stage(scene)}">${reactionScene(r)}${says(r, inCourt(scene) ? seatAt(JURORS[r.reply?.who])[0] / 3.6 : hearer(r) === 'A' ? 20 : 80)}<p class="big">${news.map(esc).join('<br>')}</p></div>
  <div class="foot"><p>${lost.length || r.addedHere ? `${lost.length ? `You lost ${plural(lost.length, 'detail')}` : 'You added something'}${up ? `, so ${show.meter === 'Trust' ? 'trust drops' : 'the jury shrinks'} by ${-up}` : ''}.` : r.level === show.full ? `Every detail got through. ${show.meter === 'Trust' ? 'Trust can’t get any higher.' : 'All twelve are with you.'}` : `Every detail got through, so ${show.meter === 'Trust' ? 'trust grows' : 'one more juror follows'}.`}</p>${button('sceneon', last ? 'See how it ends' : 'Next line', 'main')}</div>${inCourt(scene) ? '' : pulse(r)}`;
}

function sceneEnd(x) {
  if (x.trial) return trialEnd(x);
  const scene = scriptOf(x.n), show = SHOWS[scene.kind], s = scoreRun(x);
  const best = Math.max(0, ...scenePlays(docs(), scene.kind).slice(0, -1).filter(p => p.n === x.n).map(p => p.level || 0));
  return `${meetingLast(x)}<h1>${show.ends.find(([at]) => x.level / show.full >= at)[1]}</h1>${meter(show, x.level)}
  ${outcome(s)}${best ? `<p>Your best here was ${show.meter.toLowerCase()} at ${best} of ${show.full}.</p>` : ''}${workOn(worstOf(x))}${x.calls ? `<p>${callsText(x.calls)}</p>` : ''}${restlessNote(x)}
  ${wonBack(x)}
  ${scene.sides.A[1] || scene.sides.Q[1] ? `<h3>${show.secrets}</h3><div class="space sides ${stage(scene)}">${['A', 'Q'].map(w => sideOf(scene, w)).map((a, n) => `<div>${face(n ? facing(a.draw()) : a.draw())}<b>${esc(a.them)}</b><p>${esc(a.hides)}</p></div>`).join('')}</div>` : ''}
  ${endFoot(button(scene.kind, show.next, 'main'))}`;
}

// A line and our version of it, with some details marked. The record may say something else in their place.
const spot = (parts, marks, says) => parts.map(p => marks.includes(p.k) ? `<b class="lost">${esc(says || p.text)}</b>` : esc(p.text)).join('');
const bothSides = (n, i, marks, says) => { const { who, text, answer } = lineOf(n, i), [from, to] = who === 'Q' ? ['en', 'es'] : ['es', 'en']; return `<div class="said"><p lang="${from}">${spot(numbered(text), marks)}</p><p lang="${to}">${spot(answerParts(answer), marks, says)}</p></div>`; };
function trialEnd(x) {
  const scene = scriptOf(x.n), s = scoreRun(x), wrong = scene.branches[x.turned], more = scene.branches.filter((b, n) => n !== x.turned && x.lines[b.at]?.includes(b.k));
  return `${meetingLast(x)}<h1>${wrong ? 'The wrong verdict.' : 'The right verdict.'}</h1><p class="big verdict">${esc(wrong ? wrong.verdict : scene.verdict)}</p>
  ${wrong ? `<h3>The word that turned it</h3>${bothSides(x.n, wrong.at, [wrong.k])}
    <p>Without it, the court believed that ${esc(wrong.belief)}. ${more.length ? `And ${plural(more.length, 'other loss', 'other losses')} would have turned it too.` : ''} With every word in place: ${lower(esc(scene.verdict))}</p>${button('rewind', 'Go back to that word', 'plain wide', `${x.n}:${wrong.at}`)}`
    : `<p>You carried every word that could have turned it.${s.lost ? ` ${plural(s.lost, 'smaller detail')} got lost on the way.` : ''}</p>`}
  ${outcome(s)}${workOn(worstOf(x))}
  ${wonBack(x)}
  ${endFoot(button(scene.kind, 'Another trial', 'main'))}`;
}

const sceneActs = { contact: () => go({ run: null, tab: 'games', pick: 'contact' }), race: name => openScene('contact', nextScene('contact', name).id, name), witness: () => openScene('witness'), begin() { conceal(S.run); S.run.phase = 'hear'; S.run.reply = null; go({}); play(); }, takeit: takeIt, sceneon: sceneOn, rule,
  trial(v) { S.trial = S.run.trial = !!v; keep(); draw(); },
  rewind(to) { const [id, at] = to.split(':'); openScene(scriptOf(id).kind, id); S.run.lines = S.run.lines.slice(+at); draw(); } };
