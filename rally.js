// The rally: a sentence comes over the net, you interpret it, and it comes back one detail longer. It trains your memory for consecutive.
// Lose a detail and you hear the same sentence once more, like a second serve. Lose one again and the rally is over.
const joined = (pieces, end) => pieces.join(' ').replace(/ (?=,)/g, '').replace(/^[ ,]+|[ ,]+$/g, '') + end;
for (const r of RALLIES) { // every step is a line of its own, so the marks, the word help and your progress work as in the scripts
  r.lines = r.heard.map((_, n) => [r.who, joined(r.heard.slice(0, n + 1), r.end)]);
  r.answers = r.said.map((_, n) => joined(r.said.slice(0, n + 1), r.end)); r.tape = tape(r.file);
}
const isRally = r => r.now?.mode === 'rally', rallyRuns = all => runs(all).filter(r => r.mode === 'rally'), longest = plays => Math.max(0, ...plays.map(p => p.row));

// The least played rally comes next, and the language changes from one to the next.
function nextRally() {
  const plays = rallyRuns(docs()), last = scriptOf(S.run?.now?.n || plays.at(-1)?.n), times = r => plays.filter(p => p.n === r.id).length;
  return shuffle(RALLIES.filter(r => r !== last)).sort((a, b) => times(a) + (a.who === last?.who) / 2 - times(b) - (b.who === last?.who) / 2)[0];
}
function openRally() {
  const rally = nextRally(), tool = { t: 'script', n: rally.id, mode: 'rally', pick: 'all' };
  go({ run: { day: iso(), i: null, kind: 'drill', name: 'The rally', sec: 0, results: [], tools: [tool], tool: 0, ...openTool(tool), phase: 'meet', slips: [], before: longest(rallyRuns(docs())) } });
  rally.tape.load();
}
const returnLabel = r => r.missed[r.lines[r.at]]?.length || r.addedHere ? r.fault ? 'End the rally' : 'Try it once more' : r.at + 1 === r.lines.length ? 'Finish' : 'Kept it all, make it longer';
function returned() { // after your marks: a longer sentence, a second serve, or the end
  const r = S.run, i = r.lines[r.at], lost = r.missed[i] ||= [], clean = !lost.length && !r.addedHere;
  r.slips = [...new Set([...r.slips, ...lost])];
  if (clean && r.at + 1 < r.lines.length) { r.fault = false; return nextLine(); }
  if (!clean && !r.fault) { r.added += r.addedHere ? 1 : 0; Recorder.clear(); go({ run: { ...r, fault: true, phase: 'hear', heard: false, addedHere: false, said: '', missed: {} } }); return play(); }
  const lines = { [i]: r.slips }, words = courtWords(r.now.n, lines); r.marks = lostCards(words);
  finishTool({ t: 'script', n: r.now.n, mode: 'rally', pick: 'all', lines, row: clean ? details(r.now.n, i).length : r.at && details(r.now.n, i - 1).length, added: r.added + (r.addedHere ? 1 : 0), repeats: r.repeats, ...words });
}

/* Screens ------------------------------------------------------------------ */

const NET = '<svg viewBox="0 0 120 120" aria-hidden="true"><path class="net" d="M14 96H106M60 96V58M60 58H60"/><path class="mesh" d="M54 60h12v34H54zM54 68h12M54 76h12M54 85h12M60 60v34"/><path class="arc" d="M18 84Q38 8 60 40T104 62"/><circle class="ball" cx="104" cy="62" r="9"/></svg>';
const rallyTop = r => `<p class="count">${esc(scriptOf(r.now.n).title)}. ${plural(details(r.now.n, r.lines[r.at]).length, 'detail')}${r.fault ? ', second try' : ''}.</p>`;
const beads = (n, of) => `<div class="meter" role="img" aria-label="${n} of ${of} details"><b>Details</b>${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'lit' : ''}"></i>`).join('')}</div>`;

function rallyView(r) {
  const rally = scriptOf(r.now.n), into = rally.who === 'Q' ? 'Spanish' : 'English', full = details(rally.id, rally.lines.length - 1).length;
  if (r.phase === 'meet') return `<p class="count">${esc(rally.name)}, in ${rally.who === 'Q' ? 'English' : 'Spanish'}</p><h1>${esc(rally.title)}</h1><div class="card art">${NET}</div>
    <p>Interpret the sentence into ${into}, without notes. Every time you keep it all, it comes back with one more detail. Lose something and you get one more try at that sentence.</p>
    <p class="note">${r.before ? `Your longest is ${plural(r.before, 'detail')} in one breath.` : `It starts with two details and can grow to ${full}.`} As on the exam, you get two repeats in all.</p>
    <div class="foot">${rally.tape.state === 'failed' ? '<p>The voice didn’t download, so your phone’s own voice will read. It needs silent mode off.</p>' : ''}${rally.tape.sound || rally.tape.state === 'failed' ? `<div class="two">${button('rally', 'Another one', 'plain')}${button('begin', 'Serve', 'main')}</div>` : '<p role="status">Getting the voice…</p>'}</div>`;
  return `${rallyTop(r)}${beads(details(rally.id, r.lines[r.at]).length, full)}<div class="card hear">
      ${button('play', !r.heard ? 'Play the sentence' : r.repeats < 2 ? `Repeat, ${2 - r.repeats} left` : 'No repeats left', `play ${rally.who === 'Q' ? 'en' : 'es'}`)}
      <p class="big">${r.fault ? `Once more, the same sentence. All of it, into ${into}.` : `Interpret it into ${into}, without notes.`}</p>
      ${answerTools(r)}
    </div><div class="foot">${Listen.live ? '' : button('reveal', 'Show the answer', r.heard && !listening() ? 'main' : 'plain')}</div>`;
}
function rallyEnd(x) {
  const rally = scriptOf(x.n), [[i, lost]] = Object.entries(x.lines), { answer } = lineOf(x.n, i), whole = x.row === details(x.n, rally.lines.length - 1).length, before = longest(rallyRuns(docs()).slice(0, -1)), kind = lost.length && details(x.n, i)[lost.at(-1)].kind;
  return `<h1>${whole ? 'You kept the whole sentence.' : x.row ? `${plural(x.row, 'detail')} in one breath.` : 'Out on the serve.'}</h1><p>${x.row > before ? before ? `A new best. It was ${before}.` : 'That’s the one to beat.' : `Your best is ${before}.`}${kind ? ` ${KINDS[kind].name} got away this time. Picture the scene while you listen, then tell what you see.` : ''}</p>
  <div class="said"><p lang="${rally.who === 'Q' ? 'en' : 'es'}">${esc(plain(lineOf(x.n, i).text))}</p><p lang="${rally.who === 'Q' ? 'es' : 'en'}">${answerParts(answer).map(p => lost.includes(p.k) ? `<b class="lost">${esc(p.text)}</b>` : esc(p.text)).join('')}</p></div>
  ${wonBack(x.dropped)}
  <div class="foot"><p class="count">Counted from your own marks. It isn’t an exam score.</p><div class="two">${button('leave', 'Finish', 'plain')}${button('rally', 'Next rally', 'main')}</div></div>`;
}
function rallyStats(all) {
  const plays = rallyRuns(all), best = longest(plays);
  return plays.length ? `<h2>The rally</h2><p><b class="fig">${best}</b> details in one breath is your longest.</p><ul class="rows">${plays.slice(-7).map(x => `<li><b>${short(x.day)}</b><span>${scriptOf(x.n)?.who === 'Q' ? 'Into Spanish' : 'Into English'}</span>${bar([[x.row, 'a']], best || 1)}<i>${plural(x.row, 'detail')}</i></li>`).join('')}</ul>` : '';
}
const rallyActs = { rally: openRally, returned };
