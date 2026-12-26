// Objection! Twice per mock witness, the other lawyer challenges a rendition on the record. Some are real errors, and some are bluffs.
// The record is always a bluff when it matches one of our right versions, so nothing else says which is which.
const OBJECTIONS = 2;
const isError = (n, { at, k, says }) => !answerParts(lineOf(n, at).answer).find(p => p.k === k).versions.includes(says);
const callsIn = plays => plays.flatMap(p => (p.calls || []).map(c => ({ n: p.n, ...c })));

// The ones you've met least, and never two on the same line.
function dealDoubts(scene) {
  const met = callsIn(scenePlays(docs(), scene.kind)), times = d => met.filter(c => c.n === scene.id && c.at === d.at && c.k === d.k).length;
  return shuffle(scene.doubts || []).sort((a, b) => times(a) - times(b)).filter((d, i, all) => all.findIndex(x => x.at === d.at) === i).slice(0, OBJECTIONS);
}
const doubtNow = r => (r.doubts || []).find(d => d.at === r.lines[r.at] && !r.calls.some(c => c.at === d.at));
function rule(stood) { // the judge decides, and the jury notices
  const r = S.run, { at, k } = doubtNow(r), real = isError(r.now.n, doubtNow(r)), right = real !== !!+stood;
  r.ruled = doubtNow(r); r.calls.push({ at, k, real, right }); r.was = r.level; r.level = Math.max(0, Math.min(SHOWS[sceneOf(r).kind].full, r.level + (right ? 1 : -1)));
  r.phase = 'ruling'; answerBack(r, 'Judge', real ? 'sustained' : 'overruled'); go({}); talkBack();
}

/* Screens ------------------------------------------------------------------ */

const recordBox = (r, d) => bothSides(r.now.n, d.at, [d.k], d.says);
const objectionView = (r, show, d = doubtNow(r)) => `${objectionScene(r)}<p class="count">The other lawyer stands up.</p><h1>Objection!</h1><p class="big">“${esc(d.claim.replace(/“/g, '‘').replace(/”/g, '’'))}”</p>
  <h3>On the record</h3>${recordBox(r, d)}<p>Judge the words you see here, even if you said it another way. The lawyer may be bluffing.</p>
  <div class="foot"><div class="two">${button('rule', 'Correct it', 'main', 0)}${button('rule', 'Stand by it', 'main', 1)}</div></div>`;
function rulingView(r, show) {
  const d = r.ruled, { real, right } = r.calls.at(-1), part = answerParts(lineOf(r.now.n, d.at).answer).find(p => p.k === d.k), up = r.level - r.was;
  return `${rulingScene(r)}<p class="count">The judge has decided.</p>${pulse(r)}<h1>${real ? right ? 'Sustained, and you caught it.' : 'Sustained. That error was real.' : right ? 'Overruled. It was a bluff.' : 'It was a bluff, and you gave in.'}</h1>
  <p>${esc(d.why)}</p>${real ? bothSides(r.now.n, d.at, [d.k]) : recordBox(r, d)}
  <p class="note">Say it aloud: “Your Honor, ${real ? `the interpreter would like to correct the record. The correct rendition is <b>${esc(part.text)}</b>.` : 'the interpreter stands by the rendition.'}” You’re always “the interpreter”, so the record shows who is speaking.</p>
  <div class="foot">${up ? `<p>${up > 0 ? 'One more juror trusts you.' : 'One juror isn’t so sure about you now.'}</p>` : ''}${button('sceneon', r.at + 1 === r.lines.length || !r.level ? 'See how it ends' : 'Next line', 'main')}</div>`;
}
function callsText(calls) {
  const right = calls.filter(c => c.right).length, fooled = calls.filter(c => !c.real && !c.right).length, slipped = calls.filter(c => c.real && !c.right).length;
  return calls.length ? `You called ${right} of ${plural(calls.length, 'objection')} right.${fooled ? ` ${plural(fooled, 'bluff')} fooled you.` : ''}${slipped ? ` ${plural(slipped, 'real error')} got through.` : ''}` : '';
}
