// Cases made from your books. Each one is a small file that you add yourself. It stays on this phone, and its text is only ever shown or read aloud.
// The file's format is written down in book-cases/FORMAT.md, next to an example.
const CASE_FORMAT = 'interpreter-case/1';

// Turns a file into a case the games can play, or throws a plain reason why not.
function readCase(text) {
  const stop = why => { throw new Error(why); }, isList = v => Array.isArray(v) ? v : [];
  if (text.length > 2e5) stop('This file is too big to be a case.');
  let file; try { file = JSON.parse(text); } catch { stop('This isn’t a case file, or it arrived cut short.'); }
  if (file?.format !== CASE_FORMAT) stop('This isn’t a case file that this app knows.');
  const words = (v, what, max = 400) => typeof v !== 'string' || !v.trim() ? stop(`${what} is missing.`) : v.length > max ? stop(`${what} is too long.`) : /[<>{}|\u0000-\u001f]/.test(v) ? stop(`${what} has a sign that a case can’t have.`) : v.trim();
  let unlisted = 0;
  const line = (l, where, who) => {
    const says = words(l?.says, `${where}, what is said,`), answer = words(l.answer, `${where}, the answer`), found = isList(l.details); if (!found.length || found.length > 7) stop(`${where} needs one to seven details.`);
    const spots = found.map(d => {
      const heard = words(d?.heard, `${where}, a detail`, 160), right = isList(d.right).map(v => words(v, `${where}, a detail’s answer`, 160)); if (!Object.hasOwn(KINDS, d.kind) || !right.length || right.length > 8) stop(`${where} has a detail with no kind or no answer.`);
      if (d.term != null && !Object.hasOwn(WORDS, d.term)) stop(`${where} names a court term that isn’t on the list.`);
      const key = d.term || d.kind === 'l' && Object.keys(WORDS).find(key => termHeard(heard, term(key)[who === 'Q' ? 'en' : 'es'], who === 'Q' ? 'en' : 'es') === true); if (d.kind === 'l' && !key) unlisted++;
      return { kind: d.kind, key, heard, right, at: says.indexOf(heard), to: answer.indexOf(right[0]) };
    }).sort((a, b) => a.at - b.at).map((d, k) => ({ ...d, k }));
    const mark = (whole, list, from, size, put) => list.reduceRight(([out, end], d) => { if (d[from] < 0 || d[from] + size(d) > end) stop(`${where} doesn’t hold “${from === 'at' ? d.heard : d.right[0]}” word for word, or holds it twice.`); return [out.slice(0, d[from]) + put(d) + out.slice(d[from] + size(d)), d[from]]; }, [whole, whole.length])[0];
    return [[who, mark(says, spots, 'at', d => d.heard.length, d => `{${d.kind}${d.key ? '@' + d.key : ''}:${d.heard}}`)], mark(answer, [...spots].sort((a, b) => a.to - b.to), 'to', d => d.right[0].length, d => `{${d.k + 1}:${d.right.join('|')}}`)];
  };
  const several = (list, name, who) => { list = isList(list); if (list.length < 4 || list.length > 30) stop(`${name} needs 4 to 30 lines.`); const all = list.map((l, i) => line(l, `Line ${i + 1} of ${lower(name)}`, who(l, i))); return { lines: all.map(([l]) => l), answers: all.map(([, a]) => a) }; };
  const side = (p, what) => [words(p?.name, `${what}’s name`, 40), p.notice ? words(p.notice, `What to notice about ${lower(what)}`, 200) : '', words(p.hint, `A line about ${lower(what)}`, 200), 1], title = words(file.title, 'The title', 80), book = words(file.book, 'The book', 120);
  if (!file.hearing && !file.speech) stop('This case has no hearing and no speech.');
  const hearing = file.hearing && { kind: 'book', title, book, place: words(file.place, 'The place', 160), sides: { A: side(file.witness, 'The witness'), Q: side(file.lawyer, 'The lawyer') }, turns: {}, cuts: {},
    ...several(file.hearing, 'The hearing', (l, i) => ({ witness: 'A', lawyer: 'Q' })[l?.who] || stop(`Line ${i + 1} of the hearing doesn’t say who speaks.`)) };
  const speech = file.speech && { kind: 'book', case: title, book, part: words(file.speech.part, 'The speech’s name', 60), who: words(file.speech.who, 'The speaker', 60), wpm: 150, ...several(file.speech.lines, 'The speech', () => 'Q') };
  if (speech) { // no recording, so each line gets a length from its words, and every second one ends on a phrase to time
    speech.cuts = speech.lines.map(([, l]) => [0, plain(l).split(' ').length * 60 / speech.wpm * BYTES]); speech.cues = Object.fromEntries(speech.lines.map(([, l], i) => [i, [segments(l).filter(s => s.kind).length - 1, speech.cuts[i][1] / BYTES]]).filter(([i]) => i % 2));
  }
  return { title, book, hearing, speech, unlisted };
}

const Cases = {
  files: Local.get('cases') || [], list: [],
  load() { this.list = this.files.flatMap(({ at, text }) => { try { const c = readCase(text); if (c.hearing) c.hearing.id = 'book-' + at; if (c.speech) c.speech.id = 'speech-' + at; return [{ at, ...c }]; } catch { return []; } }); },
  get scenes() { return this.list.flatMap(c => c.hearing || []); }, get speeches() { return this.list.flatMap(c => c.speech || []); },
  keep(files) { const before = this.files; Local.set('cases', files); if ((Local.get('cases') || []).length !== files.length) { Local.set('cases', before); throw new Error('Your phone has no room left for this case. Remove one first.'); } this.files = files; this.load(); },
  add(text) {
    const c = readCase(text); if (this.files.some(f => f.text === text)) throw new Error('You already have this case.');
    if (this.speeches.concat(COURT.parts).some(p => c.speech && p.case === c.title)) throw new Error('You already have a case with this title.');
    this.keep([...this.files, { at: Date.now(), text }]); return c;
  },
};

// Reads a speech with the phone's own voice, line by line, on the same clock as the recorded ones. It learns how fast the voice is and corrects as it goes.
const Reader = {
  line: null,
  now() { const l = this.line; return !l ? 0 : l.at + (l.done ? secs(l.cut) : Math.min(secs(l.cut), l.began ? (performance.now() - l.began) / 1000 * this.rate : 0)); },
  play({ lines, rate }, pace, { ended, otherwise }) {
    Voice.hush(); this.rate = rate; let n = 0, speed = pace / 170;
    const next = () => {
      if (n === lines.length) { Voice.last = null; return ended(); }
      const l = lines[n++], count = l.text.split(' ').length, u = Voice.last = new SpeechSynthesisUtterance(l.text), mine = f => () => { if (Voice.last === u) f(); }; this.line = { ...l, began: 0, done: false };
      const voice = Voice.best('en'); u.lang = 'en-US'; if (voice) u.voice = voice; u.rate = Math.max(.5, Math.min(1.8, speed)); const silent = setTimeout(mine(() => { Voice.hush(); otherwise(); }), 4000);
      u.onstart = mine(() => { clearTimeout(silent); this.line.began = performance.now(); }); u.onerror = mine(() => { clearTimeout(silent); Voice.hush(); otherwise(); });
      u.onend = mine(() => { clearTimeout(silent); this.line.done = true; const took = (performance.now() - this.line.began) / 1000; if (took > 1) speed *= Math.max(.7, Math.min(1.4, pace / (count / took * 60))); setTimeout(mine(next), 250); });
      speechSynthesis.speak(u);
    };
    next();
  },
};

/* Screens ------------------------------------------------------------------ */

const caseNote = c => `Written by AI from ${esc(c.book)}, and nobody has checked the answers.`;
const casesView = () => `<h2>From your books</h2><p>${Cases.list.length ? 'These cases live only on this phone. Your phone’s own voice reads them, so turn silent mode off.' : 'A case made from one of your books comes as a small file. Add it here and it plays like the others. It stays on this phone.'}</p>
  ${Cases.list.length ? `<ul class="own">${Cases.list.map(c => `<li><b>${esc(c.title)}</b><span>${esc(c.book)}${c.unlisted ? `. ${plural(c.unlisted, 'legal word')} not on the checked list` : ''}</span><div>${c.hearing ? button('bookscene', 'Witness', 'small', c.hearing.id) : ''}${c.speech ? button('bookspeech', 'Simultaneous', 'small', c.title) : ''}${button('uncase', 'Remove', 'link', c.at)}</div></li>`).join('')}</ul>` : ''}
  <label class="file">Add a case file<input type="file" accept=".json,application/json" data-case></label>`;
document.addEventListener('change', async e => {
  if (!e.target.matches('[data-case]') || !e.target.files[0]) return;
  try { const c = Cases.add(await e.target.files[0].text()); draw(); say(`Added “${c.title}”.`); } catch (why) { say(`${why.message} Nothing was added.`); }
  e.target.value = '';
});
const caseActs = {
  bookscene: id => openScene('book', id), book: () => openScene('book'), bookspeech(name) { S.sim = { ...simSet(), case: name, part: 0 }; simActs.sim(); },
  uncase(at) { const before = Cases.files; Cases.keep(before.filter(f => f.at !== +at)); draw(); say('Removed. What you practised stays.', () => { Cases.keep(before); draw(); }); },
};
