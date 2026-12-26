// What the races of First contact remember. Nothing here is saved: it's worked out from your rounds, so the ones you played before they had a memory count too.
// A case that ends in peace opens the one that comes after it, and five of those open the last one, where all eight sit down.
const PEACE = 5, QUORUM = 5, FRIENDS = 3; // trust, later cases, and talks in peace before a race is your ally
const inPeace = p => p.level >= PEACE, followUps = () => SEQUELS.scenes.filter(s => s.after), THE_TABLE = SEQUELS.scenes.find(s => s.table);

// Everything a race can come to believe because of you: the words that matter in a case, and the one in the document that opened it. "fix" is the line that corrects the record.
const matters = s => [...s.branches.map((b, n) => ({ ...b, id: s.id, n, fix: 'c' + b.at })), ...s.doc ? [{ ...s.doc, id: s.id, n: 'd', fix: 'd2' }] : []];
function memory(all = docs()) {
  const heard = {}, talks = {}, read = {}; let turn = 0; // they go by the last time you carried a line, and in a round the correction comes after it
  const hears = (id, fix, lost) => heard[id + fix] = { lost, turn: turn++ };
  for (const r of runs(all)) {
    const s = r.mode === 'scene' || r.mode === 'sight' ? scriptOf(r.n) : null, { doc } = s?.story ? scriptOf(s.story) : {};
    if (doc) { read[r.n] = true; hears(s.story, 'd2', r.lines[doc.at] || []); }
    if (s?.kind !== 'contact') continue;
    for (const [i, lost] of Object.entries(r.lines)) hears(r.n, i.replace(/^[cw]?(?=\d)/, 'c'), lost);
    if (r.level != null) (talks[r.n] ||= []).push(r);
  }
  const beliefs = SHOWS.contact.scenes.flatMap(s => matters(s).map(b => ({ ...b, race: believer(s, b), ...heard[b.id + b.fix] }))).filter(b => b.lost?.includes(b.k)).sort((a, b) => b.turn - a.turn);
  const calm = id => !!talks[id]?.some(inPeace), settled = followUps().filter(s => calm(s.id)).length;
  return { talks, beliefs, settled, calm, read, founded: !!talks[THE_TABLE.id]?.some(t => t.yes?.length >= QUORUM), isOpen: s => s.after ? calm(s.after) && !!read[s.doc.paper] : !s.table || settled >= QUORUM };
}

// Everyone at the table speaks once, and whoever speaks next is the one who listens. In every other talk there are two sides.
const placeOf = (scene, i = 0) => /^b/.test(i) ? scene.branches[i.slice(1)].at : /^[de]/.test(i) ? 0 : +String(i).replace(/\D/, '');
function raceAt(scene, who, i) { if (!scene.table) return scene.sides[who][0]; const at = placeOf(scene, i); return scene.table[(scene.lines[at][0] === who ? at : at + 1) % scene.table.length]; }
const believer = (scene, b) => raceAt(scene, lineOf(scene.id, b.fix).who === 'Q' ? 'A' : 'Q', b.fix), listenerOf = paper => paper.story && scriptOf(paper.story).sides[paper.who === 'Q' ? 'A' : 'Q'][0];

// How a race feels about you, and why. A wrong belief or a talk without peace makes it wary until you put that right.
const FEELS = { new: 'Not met yet', peace: 'At peace', ally: 'Ally', wary: 'Wary of you' };
function standing(race, m = memory()) {
  const belief = m.beliefs.find(b => b.race === race && !scriptOf(b.id).table), talks = Object.entries(m.talks).filter(([id]) => hasRace(scriptOf(id), race)).map(([id, list]) => ({ id, last: list.at(-1) })), sour = talks.find(t => !inPeace(t.last));
  if (belief) return { is: 'wary', why: `They still believe that ${belief.belief}.` };
  if (sour) return { is: 'wary', why: `“${scriptOf(sour.id).title}” ended without peace.` };
  return !talks.length ? { is: 'new', why: '' } : { is: talks.length >= FRIENDS ? 'ally' : 'peace', why: `${plural(talks.length, 'talk')} with them ended in peace.` };
}
const HEAD_START = { ally: 1, wary: -1 }, opening = (scene, m) => SHOWS.contact.start + (scene.table ? 0 : ['A', 'Q'].reduce((n, who) => n + (HEAD_START[standing(scene.sides[who][0], m).is] || 0), 0));

// The lines you'll hear. A later case opens with what they took from the one before, and they bring up the document you read for them. At the table a wary race says something else.
const cameWith = (scene, m) => m.beliefs.find(b => b.id === scene.after && b.n !== 'd'), misread = (scene, m) => m.beliefs.find(b => b.id === scene.id && b.n === 'd');
function linesNow(scene, m) {
  const lines = scene.lines.map((_, i) => i); if (scene.table) return lines.map(i => standing(scene.table[i], m).is === 'wary' ? 'w' + i : i); if (!scene.after) return lines;
  const paper = misread(scene, m) ? ['d1', 'd2'] : ['d0']; lines.unshift('e' + (1 + (cameWith(scene, m)?.n ?? -1)));
  return scene.about[0].line[0] === scene.openers[0].line[0] ? [...lines, ...paper] : [...paper, ...lines]; // so that the two sides take turns
}

// Where a lost word turns the talk: they act on what they believe, and then you get to correct the record.
const turnOf = (scene, i, lost) => /^w?\d+$/.test(i) ? (scene.branches || []).findIndex(b => b.at === placeOf(scene, i) && lost.includes(b.k)) : -1;
const turning = r => (r.trial ? r.turned == null : r.level) && r.mend == null ? turnOf(sceneOf(r), r.lines[r.at], lostIn(r, r.lines[r.at])) : -1;
const isFix = i => /^(c|d2)/.test(i), fixing = r => isFix(r.lines[r.at]) && matters(sceneOf(r)).find(b => b.fix === r.lines[r.at]), isFixed = r => fixing(r) && !lostIn(r, r.lines[r.at]).includes(fixing(r).k);
const sourceOf = b => { const { who, text } = lineOf(b.id, b.fix); return `<q lang="${who === 'Q' ? 'en' : 'es'}">${esc(numbered(text).find(p => p.k === b.k).text.replace(/[¡!¿?.“”]/g, ''))}</q>`; };
function mend(to) {
  const [id, n] = to.split(':'), tool = { t: 'script', n: id, mode: 'scene', pick: 'scene' }, b = matters(scriptOf(id)).find(b => String(b.n) === n);
  openGame('Correct the record', tool, { ...openTool(tool), lines: [b.fix], mend: b.n, level: PEACE }); tapeOf(scriptOf(id)).load();
}
// At the table a race votes yes if it trusts you, or if you carried every word it said tonight. If the table still believes in the war, nobody votes.
function votes(r) {
  const scene = sceneOf(r), m = memory(), war = scene.branches.at(-1), lostAt = at => lostIn(r, r.lines.find(i => /^w?\d+$/.test(i) && placeOf(scene, i) === at));
  if (!r.level || (r.missed['c' + war.at] || lostAt(war.at)).includes(war.k)) return [];
  return scene.table.filter((race, at) => standing(race, m).is !== 'wary' || !lostAt(at).length);
}

/* Screens ------------------------------------------------------------------ */

const seats = (m, on = race => standing(race, m).is) => `<div class="seats">${THE_TABLE.table.map(race => `<i class="${on(race)}" style="--foe:${ALIENS[race].color};--dark:${ALIENS[race].dark}">${face(ALIENS[race].draw())}<b>${race}</b></i>`).join('')}</div>`;
const fixButton = (b, label, cls = 'plain') => button('mend', label, cls, `${b.id}:${b.n}`);
const courtNews = m => m.founded ? 'The Court of Eight is open, and you’re its interpreter.' : m.isOpen(THE_TABLE) ? 'The Court of Eight can meet. All it needs is you.' : `${m.settled} of ${QUORUM} later cases settled. At ${QUORUM}, the Court of Eight can meet.`;

// What comes next in the story: a document to read aloud, the case that it opens, or the table.
function stepOf(s, m) {
  if (!m.calm(s.after) || m.talks[s.id]) return null; if (m.read[s.doc.paper]) return { act: 'case', id: s.id, title: s.title };
  return { act: 'document', id: s.doc.paper, title: scriptOf(s.doc.paper).title };
}
const waiting = (m, race) => followUps().filter(s => !race || hasRace(s, race)).map(s => stepOf(s, m)).filter(Boolean);
const nextCase = m => m.isOpen(THE_TABLE) && !m.founded ? { act: 'case', id: THE_TABLE.id, title: THE_TABLE.title } : waiting(m)[0];
const stepButton = ({ act, id, title }) => button(act, `${act === 'document' ? 'Next, a document' : 'Next'}: ${esc(title)}`, 'main', id);
const openRace = name => { const [step] = waiting(memory(), name); step ? storyActs[step.act](step.id) : openScene('contact', nextScene('contact', name).id, name); };
const storyActs = { race: openRace, case: id => openScene('contact', id), document: id => openPaper(id), mend };
function storyView(m) {
  const [first, ...more] = m.beliefs;
  return `${seats(m)}<p class="count">${courtNews(m)}</p>${m.founded ? button('case', 'Sit down at the table again', 'plain wide', THE_TABLE.id) : ''}
  ${first ? `<div class="note"><p><b>The ${first.race} still believe that ${esc(first.belief)}.</b> ${sourceOf(first)} got lost in “${esc(whereLost(first))}”.${more.length ? ` ${plural(more.length, 'more wrong belief is', 'more wrong beliefs are')} waiting after this.` : ''}</p>${fixButton(first, 'Correct the record, one line')}</div>` : ''}`;
}
const whereLost = b => scriptOf(b.paper || b.id).title;

// Before a talk: how each side feels about you, and what happened last time.
const feelsLine = (race, m) => { const { is, why } = standing(race, m); return is === 'new' ? '' : `<p class="feels ${is}"><b>${FEELS[is]}.</b> ${esc(why)}</p>`; };
function beforeTalk(scene, r, m) {
  const parent = scene.after && scriptOf(scene.after), wrong = parent && cameWith(scene, m), fix = wrong || parent && misread(scene, m), wary = scene.table?.filter(race => standing(race, m).is === 'wary') || [];
  return `${parent ? `<p class="note"><b>Last time, in “${esc(parent.title)}”:</b> ${esc(wrong ? wrong.verdict : parent.verdict)}</p>${fix ? fixButton(fix, 'Correct the record first', 'plain wide') : ''}` : ''}
  ${scene.table ? `<p>Ninety years ago they had one court, and it fell apart in one night. Tonight everybody speaks once. A race votes yes if it trusts you, or if you carry every word it says. The court needs ${QUORUM} votes.</p>${wary.length ? `<p class="note"><b>Wary of you:</b> ${listed(wary.map(race => `the ${race}`))}. They’ll say so.</p>` : ''}` : ''}
  ${!r.trial && r.level !== SHOWS.contact.start ? `<p class="note">Trust starts at ${r.level}, because of how they feel about you.</p>` : ''}`;
}

// During one: why this line came up.
function whyNow(r) {
  if (r.trial) return ''; const scene = sceneOf(r), i = r.lines[r.at], m = memory(), b = fixing(r);
  if (b) return `<p class="note"><b>Correct the record.</b> Say it again, with ${sourceOf(b)} in place. In court you’d say it like this: “The interpreter wishes to correct the record.”</p>`;
  const now = /^b/.test(i) && matters(scene)[i.slice(1)], before = /^e[12]/.test(i) ? cameWith(scene, m) : i === 'd1' && misread(scene, m);
  return now ? `<p class="note">The ${believer(scene, now)} believe that ${esc(now.belief)}.</p>` : before ? `<p class="note">The ${before.race} still believe that ${esc(before.belief)}, because ${sourceOf(before)} got lost in “${esc(whereLost(before))}”.</p>` : '';
}

// After one: what they took from it, and what it opened.
function whatCameOfIt(x) {
  const scene = scriptOf(x.n), m = memory(), wrong = m.beliefs.filter(b => b.id === x.n), fixed = Object.keys(x.lines).filter(isFix).length > wrong.length;
  return `${wrong.length ? `<h3>What they still believe</h3>${wrong.map(b => `<p class="note"><b>The ${b.race} believe that ${esc(b.belief)}.</b>${b.verdict ? ` If nobody corrects it: ${esc(b.verdict)}` : ''}</p>`).join('')}${fixButton(wrong[0], 'Correct the record, one line', 'plain wide')}`
    : inPeace(x) ? `<h3>What came of it</h3><p class="big verdict">${esc(scene.verdict)}</p>${fixed ? '<p>You lost a word that mattered, and you corrected the record in time.</p>' : ''}` : ''}
  ${scene.after ? `<p>${courtNews(m)}</p>` : ''}`;
}
// The button after a talk or a document: first whatever that one opened.
function afterTalk(n) { const m = memory(), own = followUps().find(s => s.after === n || s.doc.paper === n), next = own && stepOf(own, m) || nextCase(m); return next ? stepButton(next) : button('contact', SHOWS.contact.next, 'main'); }

// A document on the way to the next case.
function whyRead(paper) { const s = scriptOf(paper.story), [a, q] = ['A', 'Q'].map(who => s.sides[who][0]); return `<p class="note">The ${a} and the ${q} both go by this one, and the ${listenerOf(paper)} only know it through you. It opens the next case, “${esc(s.title)}”, however it goes. They’ll bring up what you said.</p>`; }
function whatTheyHeard(x) {
  const b = misread(scriptOf(scriptOf(x.n).story), memory()); return b ? `<p class="note"><b>The ${b.race} now believe that ${esc(b.belief)}.</b> ${sourceOf(b)} got lost, and they’ll act on it.</p>${fixButton(b, 'Correct the record, one line', 'plain wide')}` : `<p>The ${listenerOf(scriptOf(x.n))} got the part that matters most to them.</p>`;
}

function tableEnd(x) {
  const scene = scriptOf(x.n), won = x.yes.length >= QUORUM, war = memory().beliefs.find(b => b.id === x.n && b.n === scene.branches.length - 1), no = scene.table.filter(race => !x.yes.includes(race));
  return `<h1>${won ? 'The Court of Eight is open.' : 'The table breaks up.'}</h1><p class="big verdict">${esc(won ? scene.verdict : war ? war.verdict : x.level ? `Only ${x.yes.length} of the ${QUORUM} votes it needed.` : 'Trust ran out before the vote.')}</p>
  ${seats(null, race => x.yes.includes(race) ? 'ally' : 'wary')}${no.length && !war && x.level ? `<p>No vote from ${listed(no.map(race => `the ${race}`))}. They were wary of you, and part of what they said got lost tonight. You can win them back and sit down again.</p>` : ''}
  ${outcome(scoreRun(x))}${workOn(worstOf(x))}${whatIsLeft(x)}${wonBack(x)}${endFoot(won ? button('contact', 'Back to the races', 'main') : button('case', 'Sit down again', 'main', x.n))}`;
}
const whatIsLeft = x => { const [b] = memory().beliefs.filter(b => b.id === x.n); return b ? fixButton(b, 'Correct the record, one line', 'plain wide') : ''; };

function mendEnd(x) {
  const scene = scriptOf(x.n), b = matters(scene).find(b => b.n === x.mend), race = believer(scene, b), m = memory(), still = x.lines[b.fix].includes(b.k), [next] = m.beliefs, now = standing(race, m);
  return `<h1>${still ? `The ${race} still believe it.` : `The ${race} know now.`}</h1><p class="big">${still ? `They believe that ${esc(b.belief)}.` : `They had believed that ${esc(b.belief)}. You corrected the record.`}</p>
  ${bothSides(x.n, b.fix, [b.k])}${still ? '' : `<p class="feels ${now.is}"><b>${FEELS[now.is]}.</b> ${esc(now.why)}</p>`}
  ${wonBack(x)}${endFoot(still ? fixButton(b, 'Try again', 'main') : next ? fixButton(next, 'The next one', 'main') : afterTalk(b.paper || x.n))}`;
}
