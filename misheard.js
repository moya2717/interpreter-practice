// What your phone got wrong. It hears with a guess, so you see its words first, tap the ones it changed, and only then get marks.
// Each fix goes on a list that stays on this phone.
const Misheard = {
  list: Local.get('misheard') || [],
  set(list) { this.list = list; this.pairs = null; Local.set('misheard', list); },
  add(heard, meant, lang, line) { this.set([...this.list, { heard, meant, lang, line, day: iso() }].slice(-300)); },
  // A swap you've fixed before makes the phone's word doubtful from then on.
  knows(meant, heard, lang) {
    this.pairs ||= new Set(this.list.flatMap(m => { const l = m.lang.slice(0, 2); return tokens(m.heard, l).length === 1 ? tokens(m.meant, l).map(w => `${l} ${tokens(m.heard, l)[0]} ${w}`) : []; }));
    return this.pairs.has(`${lang} ${heard} ${meant}`);
  },
  text() { return this.list.map(m => `${m.day}, ${EARS[m.lang] || 'English'}: heard “${m.heard}”, I said “${m.meant || '(nothing)'}”, in “${m.line}”`).join('\n'); },
};
const EARS = { 'es-US': 'United States', 'es-MX': 'Mexico', 'es-419': 'Latin America', 'es-ES': 'Spain' };

// The phone's guesses for one stretch of speech, best first. A Spanish answer has no English words, so a guess with fewer of them comes first.
// That never looks at the right answer, so it can't hide a mistake.
const english = text => tokens(text, 'es').filter(w => ENGLISH.has(w)).length;
const tidy = (guesses, lang) => lang === 'es' ? guesses.map(g => [english(g), g]).sort((a, b) => a[0] - b[0]).map(g => g[1]) : guesses;

// Your answer as the phone wrote it. Tap a word to change it: the phone's other guesses for that spot are offered first.
const saidWords = r => r.said.split(' ').map((w, i) => `<button class="word" data-do="fix" data-arg="${i}" ${r.fixing === i ? 'aria-pressed="true"' : ''}>${esc(w)}</button>`).join(' ') + (r.fixing == null ? '' : fixForm(r));
const bare = w => w.replace(/^[¿¡“"]+|[.,;:?!”"]+$/g, '');
function fixForm(r) {
  const words = r.said.split(' '), now = bare(words[r.fixing] || ''), others = [...new Set(r.guesses.map(g => g.split(' ')).filter(g => g.length === words.length).map(g => bare(g[r.fixing])))].filter(w => w && w !== now);
  return `<span class="form fix">${others.length ? `<span class="chips">${others.map(w => button('meant', esc(w), 'small', w)).join('')}</span>` : ''}<label for="meant">What did you say there?</label><input id="meant" autocapitalize="off" autocomplete="off" value="${esc(S.form.meant ?? now)}"><span class="two">${button('fix', 'Never mind', 'plain', r.fixing)}${button('meant', 'Change it', 'main')}</span></span>`;
}
const misheardActs = {
  fix(i) { const r = S.run; r.fixing = r.fixing === +i ? null : +i; delete S.form.meant; draw(); keep(); },
  meant(word) {
    const r = S.run, lang = wants(r), words = r.said.split(' '), heard = bare(words[r.fixing]), meant = word || (S.form.meant ?? heard).trim(), i = r.fixing; r.fixing = null; delete S.form.meant;
    if (meant === heard) return draw();
    Misheard.add(heard, meant, Listen.tongue(lang), r.said);
    r.guesses = r.guesses.map(g => g.split(' ')).map(g => g.length === words.length ? g.map((w, n) => n === i ? words[i].replace(heard, () => meant) : w).filter(Boolean).join(' ') : g.join(' ')); r.said = r.guesses[0];
    r.check ? (draw(), keep()) : markAnswer();
  },
  misheardcopy(_, el) { navigator.clipboard.writeText(Misheard.text()).then(() => el.textContent = 'Copied', () => el.textContent = 'Copying isn’t allowed here'); },
  misheardclear() { const old = Misheard.list; Misheard.set([]); draw(); say('Deleted.', () => { Misheard.set(old); draw(); }); },
};
const misheardList = () => `<h3>Words your phone got wrong</h3>${Misheard.list.length ? `<ul class="log">${Misheard.list.slice(-8).reverse().map(m => `<li><b>${short(m.day)}</b><span>It wrote “${esc(m.heard)}”. You said ${m.meant ? `“${esc(m.meant)}”` : 'nothing there'}.</span></li>`).join('')}</ul><div class="two">${button('misheardclear', 'Delete the list', 'plain')}${button('misheardcopy', 'Copy the list', 'plain')}</div><p>${plural(Misheard.list.length, 'fix', 'fixes')}, kept only on this phone, as text. Copy the list and paste it to Claude to help improve the app.</p>` : '<p>When you fix a word, it’s listed here, only on this phone.</p>'}`;
