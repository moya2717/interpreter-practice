// What your phone got wrong. It hears with a guess, so you see its words first, tap the ones it changed, and only then get marks.
// The fixes you end up with go on a list that stays on this phone.
const Misheard = {
  all: Local.get('misheard') || [],
  set(all) { this.all = all; this.pairs = null; Local.set('misheard', all); },
  // One entry for each stretch you changed, once you're done changing. before: how many this same answer added the last time.
  add(raw, said, lang, before = 0) { const found = changes(raw, said).map(c => ({ ...c, lang, line: raw, day: iso() })); if (found.length || before) this.set([...this.all.slice(0, this.all.length - before), ...found].slice(-300)); return found.length; },
  // Version 50 and older wrote down every word of a doubled answer that you took out. Those weren't the phone's mishearings, so they don't count.
  get list() { let whole = null; return this.all.filter(({ line }) => { if (twice(line)) whole = once([line])[0]; return !(whole && line !== whole && line.startsWith(whole)); }); },
  // A swap you've fixed before makes the phone's word doubtful from then on.
  knows(meant, heard, lang) {
    this.pairs ||= new Set(this.list.flatMap(m => { const l = m.lang.slice(0, 2); return tokens(m.heard, l).length === 1 ? tokens(m.meant, l).map(w => `${l} ${tokens(m.heard, l)[0]} ${w}`) : []; }));
    return this.pairs.has(`${lang} ${heard} ${meant}`);
  },
  // The same words with the swaps you've fixed before put right.
  fixed(text, lang) { const mine = this.list.filter(m => m.meant && m.lang.startsWith(lang)); return text.split(' ').map(w => mine.findLast(m => m.heard.toLowerCase() === w.toLowerCase())?.meant || w).join(' '); },
  text() { return this.list.map(m => `${m.day}, ${EARS[m.lang] || 'English'}: heard “${m.heard}”, I said “${m.meant || '(nothing)'}”, in “${m.line}”`).join('\n'); },
};
// The stretches where two texts differ, with the words they share left out.
function changes(raw, said) {
  const a = raw.split(' '), b = said.split(' '), same = a.map(() => Array(b.length + 1).fill(0)), out = []; same.push(Array(b.length + 1).fill(0)); let i = 0, j = 0, x = [], y = [];
  for (let n = a.length - 1; n >= 0; n--) for (let m = b.length - 1; m >= 0; m--) same[n][m] = a[n] === b[m] ? same[n + 1][m + 1] + 1 : Math.max(same[n + 1][m], same[n][m + 1]);
  const close = () => { if (x.length || y.length) out.push({ heard: bare(x.join(' ')), meant: bare(y.join(' ')) }); x = []; y = []; };
  while (i < a.length || j < b.length) if (a[i] === b[j]) { close(); i++; j++; } else if (j === b.length || i < a.length && same[i + 1][j] >= same[i][j + 1]) x.push(a[i++]); else y.push(b[j++]);
  close(); return out;
}
const EARS = { 'es-US': 'United States', 'es-MX': 'Mexico', 'es-419': 'Latin America', 'es-ES': 'Spain' };

// The phone's guesses for one stretch of speech, best first. A Spanish answer has no English words, so a guess with fewer of them comes first.
// That never looks at the right answer, so it can't hide a mistake.
const english = text => tokens(text, 'es').filter(w => ENGLISH.has(w)).length;
const tidy = (guesses, lang) => lang === 'es' ? guesses.map(g => [english(g), g]).sort((a, b) => a[0] - b[0]).map(g => g[1]) : guesses;

// Your answer as the phone wrote it. Tap a word to change it: the phone's other guesses for that spot are offered first.
const saidWords = (r, risks = r.check ? risky(r.said, wants(r)).flatMap(x => x.at) : []) => r.said.split(' ').map((w, i) => `<button class="word${risks.includes(i) ? ' risk' : ''}" data-do="fix" data-arg="${i}" ${r.fixing === i ? 'aria-pressed="true"' : ''}>${esc(w)}</button>`).join(' ') + (r.fixing == null ? '' : fixForm(r));
const bare = w => w.replace(/^[¿¡“"]+|[.,;:?!”"]+$/g, '');
function fixForm(r) {
  const words = r.said.split(' '), now = bare(words[r.fixing] || ''), others = [...new Set(r.guesses.map(g => g.split(' ')).filter(g => g.length === words.length).map(g => bare(g[r.fixing])))].filter(w => w && w !== now);
  return `<span class="form fix">${others.length ? `<span class="chips">${others.map(w => button('meant', esc(w), 'small', w)).join('')}</span>` : ''}<label for="meant">What did you say there?</label><input id="meant" autocapitalize="off" autocomplete="off" value="${esc(S.form.meant ?? now)}"><span class="two">${button('fix', 'Never mind', 'plain', r.fixing)}${button('meant', 'Change it', 'main')}</span></span>`;
}
const misheardActs = {
  fix(i) { const r = S.run; r.fixing = r.fixing === +i ? null : +i; delete S.form.meant; draw(); keep(); },
  meant(word) {
    const r = S.run, words = r.said.split(' '), heard = bare(words[r.fixing]), meant = word || (S.form.meant ?? heard).trim(), i = r.fixing; r.fixing = null; delete S.form.meant;
    if (meant === heard) return draw();
    r.guesses = r.guesses.map(g => g.split(' ')).map(g => g.length === words.length ? g.map((w, n) => n === i ? words[i].replace(heard, () => meant) : w).filter(Boolean).join(' ') : g.join(' ')); r.said = r.guesses[0];
    r.check ? (draw(), keep()) : markAnswer();
  },
  misheardclear() { const old = Misheard.all; Misheard.set([]); draw(); say('Deleted.', () => { Misheard.set(old); draw(); }); },
};
const misheardList = () => `<h3>Words your phone got wrong</h3>${Misheard.list.length ? `<ul class="log">${Misheard.list.slice(-8).reverse().map(m => `<li><b>${short(m.day)}</b><span>It wrote “${esc(m.heard)}”. You said ${m.meant ? `“${esc(m.meant)}”` : 'nothing there'}.</span></li>`).join('')}</ul>${button('misheardclear', 'Delete the list', 'plain')}` : '<p>When you fix a word, it’s listed here, only on this phone.</p>'}`;
