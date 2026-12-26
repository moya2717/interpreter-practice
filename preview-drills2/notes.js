// The note-taking gym: lines packed with names, dates and amounts. You jot them on paper with your own symbols, then interpret from your notes.
// Every other game trains memory alone, but the exam allows notes. Afterwards you see one way to note each line, to compare with yours.
const isNotes = r => r.now?.mode === 'notes', notesRuns = all => runs(all).filter(r => r.mode === 'notes');
for (const s of SHEETS) s.tape = tape(s.file);
const SYMBOLS = [['✓ ✗', 'yes, no'], ['→ ←', 'went to or gave, came from'], ['< >', 'before, after'], ['≈', 'about, more or less'], ['?', 'a question, or not sure'], ['$', 'money'], ['+', 'and, with'], ['=', 'is, or belongs to'], ['↑ ↓', 'went up, went down'], ['Ag', 'the police officer']];

// The sheet you've done least, from easy to hard, and sooner if it hides a word you missed.
function openNotes(slip) {
  const plays = notesRuns(docs()), times = s => plays.filter(p => p.n === s.id).length, pull = pulling(), last = S.run?.now?.n || plays.at(-1)?.n;
  const sheet = SHEETS.filter(s => s.id !== last).sort((a, b) => times(a) - pull(a.id) - times(b) + pull(b.id))[0], tool = { t: 'script', n: sheet.id, mode: 'notes', pick: 'notes' };
  openGame(GAMES.notes, tool, { ...openTool(tool), phase: 'meet', slip }); sheet.tape.load();
}

/* Screens ------------------------------------------------------------------ */

const PAD = '<svg viewBox="0 0 120 120" aria-hidden="true"><path class="sheet" d="M24 16h62v90H24z"/><path class="fold" d="M34 10v12M46 10v12M58 10v12M70 10v12"/><path class="text" d="M34 40h18M60 36l8 8M68 36l-8 8M34 58h30M34 76h14M56 76h18"/><path class="arc solid late" d="M66 94l34-46"/><circle class="ball" cx="66" cy="94" r="5"/></svg>';
const symbols = () => `<details><summary>Ten symbols to start with</summary><ul class="symbols">${SYMBOLS.map(([sign, means]) => `<li><b>${esc(sign)}</b>${means}</li>`).join('')}</ul><p>Keep the ones that come to you fast, and swap the rest for your own.</p></details>`;
function notesMeet(r) {
  const sheet = scriptOf(r.now.n), last = notesRuns(docs()).filter(x => x.n === sheet.id).at(-1), s = last && scoreRun(last), { sound, state } = sheet.tape;
  return `<p class="count">${HOW_HARD[sheet.level]}, ${sheet.lines.length} lines, both ways</p><h1>${esc(sheet.title)}</h1>${notepad(sheet)}
    <p>Get paper and a pen. Each line is packed with names, dates and amounts. Jot down what you can’t afford to lose, in your own symbols, then interpret from your notes.</p>
    <p class="note">${s ? `Last time you kept ${s.of - s.lost} of ${s.of} details. ` : ''}Numbers and names go on paper first. The story stays in your head. As on the exam, you get two repeats in all.</p>${symbols()}
    <div class="foot">${state === 'failed' ? '<p>The voices didn’t download, so your phone’s own voice will read. It needs silent mode off.</p>' : ''}${sound || state === 'failed' ? `<div class="two">${button('notes', 'Another sheet', 'plain', r.slip)}${button('begin', 'Start', 'main')}</div>` : '<p role="status">Getting the voices…</p>'}</div>`;
}
const jotOf = r => `<div class="jot"><p><b>One way to note it</b></p><p>${esc(scriptOf(r.now.n).jots[r.lines[r.at]])}</p></div>`;
const notesEnd = x => { const s = scoreRun(x); return `${notepad(scriptOf(x.n))}<h1>${s.lost ? 'Your notes are in.' : 'Your notes held it all.'}</h1>${outcome(s)}${workOn(worstOf(x))}${wonBack(x)}
  ${endFoot(button('notes', 'Another sheet', 'main'))}`; };
const notesActs = { notes: slip => openNotes(slip || '') };
