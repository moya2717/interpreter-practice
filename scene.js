// Interpreting both ways in a story: you hear a line, interpret it, mark what you lost, and see how the other side takes it.
// First contact works this way. The lines and marks are the same as in the witness scripts, so what you lose counts there too.
const SHOWS = {
  contact: { name: 'First contact', ...CONTACT, tape: tape(CONTACT.file), meter: 'Trust', start: 5, full: 10, next: 'Meet others' },
};
const SCENES = Object.values(SHOWS).flatMap(s => s.scenes);
const sceneOf = r => r.now?.mode === 'scene' && SCENES.find(s => s.id === r.now.n);
const sideOf = (scene, who) => ({ name: scene.sides[who][0], hides: scene.sides[who][1], ...ALIENS[scene.sides[who][0]] });

// The least played scene comes next, never the same aliens twice in a row, and sooner if its aliens train what you lose most.
function nextScene(kind) {
  const plays = scenePlays(docs(), kind), last = SCENES.find(s => s.id === plays.at(-1)?.n), times = s => plays.filter(p => p.n === s.id).length;
  const met = s => last && Object.values(s.sides).some(([a]) => Object.values(last.sides).some(([b]) => a === b)) ? .5 : 0;
  const weak = weakKind(docs())?.kind, helps = s => Object.values(s.sides).some(([a]) => ALIENS[a]?.kind === weak) ? -.75 : 0;
  return shuffle(SHOWS[kind].scenes.filter(s => s.id !== S.run?.now?.n && s !== last)).sort((a, b) => times(a) + met(a) + helps(a) - times(b) - met(b) - helps(b))[0];
}
function openScene(kind) {
  const show = SHOWS[kind], tool = { t: 'script', n: nextScene(kind).id, mode: 'scene', pick: 'scene' };
  go({ run: { day: iso(), i: null, kind: 'drill', name: show.name, sec: 0, results: [], tools: [tool], tool: 0, ...openTool(tool), phase: 'meet', level: show.start } });
  show.tape.load();
}

const termsOf = scene => [...new Set(scene.lines.flatMap((_, i) => details(scene.id, i).map(d => d.term)).filter(t => t && !/^trap/.test(t)))].map(term);
const termList = keys => `<ul class="six">${keys.map(term).map(t => `<li><b>${esc(t.en)}</b><span lang="es">${esc(t.es)}</span>${button('say', 'Hear it', 'small', t.es)}</li>`).join('')}</ul>`;
const lostIn = (r, i) => r.missed[i] || [];
function takeIt() { // after your marks: the other side reacts, and the meter moves
  const r = S.run, show = SHOWS[sceneOf(r).kind], lost = lostIn(r, r.lines[r.at]).length + (r.addedHere ? 1 : 0);
  r.missed[r.lines[r.at]] ||= []; r.was = r.level; r.level = Math.max(0, Math.min(show.full, r.level + (!lost ? 1 : lost > 2 ? -2 : -1)));
  r.phase = 'react'; Voice.hush(); go({});
}
function sceneOn() {
  const r = S.run; if (r.level && r.at + 1 < r.lines.length) return nextLine();
  r.added += r.addedHere ? 1 : 0; Recorder.clear();
  // A court term you lost counts as a missed card, so it comes back in your daily practice.
  const said = r.lines.slice(0, r.at + 1).flatMap(i => details(r.now.n, i).map((d, k) => d.term && [d.term, !lostIn(r, i).includes(k)])).filter(Boolean), dropped = said.filter(([, ok]) => !ok).map(([t]) => t);
  r.marks = Object.fromEntries(dropped.map(t => [t, 0]));
  finishTool({ t: 'script', n: r.now.n, mode: 'scene', pick: 'scene', lines: r.missed, added: r.added, repeats: r.repeats, level: r.level, kept: [...new Set(said.map(([t]) => t))].filter(t => !dropped.includes(t)), dropped });
}

/* Screens ------------------------------------------------------------------ */

const meter = (show, level, was = level) => `<div class="meter" role="img" aria-label="${show.meter}: ${level} of ${show.full}"><b>${show.meter}</b>${Array.from({ length: show.full }, (_, i) => `<i class="${i < level ? 'lit' : ''} ${(i < level) !== (i < was) ? 'new' : ''}"></i>`).join('')}</div>`;
const MISHEARD = {
  n: who => `${who} heard a different number, date or time.`, p: who => `${who} didn’t catch who or where.`, h: who => `It reached ${lower(who)} more certain, or less, than it was said.`,
  l: who => `A legal word went missing, and ${lower(who)} didn’t notice.`, m: who => `A piece of the story never reached ${lower(who)}.`, t: who => `${who} got the words, but not the tone.`,
};

function sceneView(r) {
  const scene = sceneOf(r), show = SHOWS[scene.kind], i = r.lines[r.at], { who } = lineOf(scene.id, i), from = who === 'Q' ? 'en' : 'es', side = sideOf(scene, who), other = sideOf(scene, who === 'Q' ? 'A' : 'Q');
  if (r.phase === 'meet') {
    const [a, q] = [sideOf(scene, 'A'), sideOf(scene, 'Q')], card = (s, lang) => `<div>${face(s.art)}<b>The ${s.name}</b><span class="${lang}">${lang === 'es' ? 'In Spanish' : 'In English'}</span><p>${s.hint}</p></div>`, ready = show.tape.sound || show.tape.state === 'failed';
    return `<p class="count">${esc(scene.place)}</p><h1>${esc(scene.title)}</h1><div class="space sides">${card(a, 'es')}${card(q, 'en')}</div>
    <p>You hear both sides through your translator, and they only hear you. Carry a whole line and trust grows. Lose or change something, even an insult, and it drops.</p>
    <p class="note">You’ll practise consecutive, both ways, with ${termsOf(scene).slice(0, 4).map(t => `<b>${esc(t.en)}</b>`).join(', ')} and more.</p>
    <div class="foot">${show.tape.state === 'failed' ? '<p>The voices didn’t download, so your phone’s own voice will read. It needs silent mode off.</p>' : ''}${ready ? `<div class="two">${button('contact', 'Meet others', 'plain')}${button('begin', 'Let them in', 'main')}</div>` : '<p role="status">Getting their voices. It’s 2 MB, and only this once.</p>'}</div>`;
  }
  const top = `<p class="count">Line ${r.at + 1} of ${r.lines.length}. The ${side.name}, in ${from === 'en' ? 'English' : 'Spanish'}.</p>`;
  if (r.phase === 'hear') return `${top}${meter(show, r.level)}<div class="card hear space">
      ${button('play', `${face(side.art)}<span>${r.heard ? 'Play it again' : 'Play the line'}</span>`, `play who ${from}`)}
      <p class="big">Interpret it into ${from === 'en' ? 'Spanish' : 'English'} for the ${other.name}.</p>
      ${r.heard && !Recorder.live ? voiceAnswer(r) : ''}
      ${r.heard && Recorder.works && !S.noMic && !Listen.live && !r.consent && !r.dictate ? button('record', Recorder.live ? 'Stop recording' : 'Record it to listen back', Recorder.live ? 'small live' : 'small') : ''}
    </div><div class="foot">${Listen.live ? '' : button('reveal', 'Show the answer', r.heard && !listening() ? 'main' : 'plain')}</div>`;
  // How it went over
  const lost = lostIn(r, i), turns = scene.turns[i] || {}, kinds = details(scene.id, i), told = lost.filter(k => turns[k]), them = `The ${other.name}`;
  const news = lost.length ? (told.length ? told.map(k => turns[k]) : [MISHEARD[kinds[lost[0]].kind](them)]).slice(0, 2) : r.addedHere ? [`${them} answer something nobody said.`] : [other.glad[r.at % 2]];
  const last = r.at + 1 === r.lines.length || !r.level, up = r.level - r.was;
  return `${top}${meter(show, r.level, r.was)}<div class="card space">${face(other.art)}<p class="big">${news.map(esc).join('<br>')}</p></div>
  <div class="foot"><p>${lost.length || r.addedHere ? `${lost.length ? `You lost ${plural(lost.length, 'detail')}` : 'You added something'}${up ? `, so trust drops by ${-up}` : ''}.` : r.level === show.full ? 'Every detail got through. Trust can’t get any higher.' : 'Every detail got through, so trust grows.'}</p>${button('sceneon', last ? 'See how it ends' : 'Next line', 'main')}</div>`;
}

const ENDINGS = [[1, 'The treaty is signed.'], [.8, 'They shake hands, or whatever those are.'], [.5, 'The peace holds, for now.'], [.05, 'They leave politely. Nobody signs.'], [0, 'The talks broke off.']];
function sceneEnd(x) {
  const scene = SCENES.find(s => s.id === x.n), show = SHOWS[scene.kind], s = scoreRun(x), worst = lostByKind([x]).filter(k => k.lost).sort((a, b) => b.lost - a.lost)[0];
  const best = Math.max(0, ...scenePlays(docs(), scene.kind).slice(0, -1).filter(p => p.n === x.n).map(p => p.level));
  return `<h1>${ENDINGS.find(([at]) => x.level / show.full >= at)[1]}</h1>${meter(show, x.level)}
  <p>You carried ${s.of - s.lost} of ${s.of} details.${best ? ` Your best here was ${best} of ${show.full} for trust.` : ''}${worst ? ` ${KINDS[worst.kind].name} were hardest: ${worst.lost} of ${worst.of} lost. ${KINDS[worst.kind].tip}` : ' Nothing was lost.'}</p>
  ${x.dropped.length ? `<h3>Court words to win back</h3>${termList([...new Set(x.dropped)])}<p class="after">They join your daily cards.</p>` : ''}
  <h3>What they weren’t saying</h3><div class="space sides">${['A', 'Q'].map(w => sideOf(scene, w)).map(a => `<div>${face(a.art)}<b>The ${a.name}</b><p>${esc(a.hides)}</p></div>`).join('')}</div>
  <div class="foot"><p class="count">Counted from your own marks. It isn’t an exam score.</p><div class="two">${button('leave', 'Finish', 'plain')}${button(scene.kind, show.next, 'main')}</div></div>`;
}

function sceneStats(all) {
  return Object.entries(SHOWS).map(([kind, show]) => { const plays = scenePlays(all, kind); return plays.length ? `<h2>${show.name}</h2><p>Details carried each time.</p><ul class="rows">${plays.slice(-7).map(x => { const s = scoreRun(x); return `<li><b>${short(x.day)}</b><span>${show.meter} ${x.level}</span>${bar([[s.of - s.lost, 'a']], s.of)}<i>${s.of - s.lost} of ${s.of}</i></li>`; }).join('')}</ul>` : ''; }).join('');
}

const sceneActs = { contact: () => openScene('contact'), begin() { S.run.phase = 'hear'; go({}); play(); }, takeit: takeIt, sceneon: sceneOn };
