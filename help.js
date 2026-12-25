// Word help: when a term goes wrong, the other words you could use, the ones that only look right, and the opposite.
// The entries are plain data (words.js), so it works with no signal and no AI.
const HELP = { es: { also: 's', near: 'n', avoid: 'x' }, en: { also: 'e', near: 'm', avoid: 'y' } };
const holds = (said, need) => need.length > 0 && need.every(w => said.some(s => s === w || s.replace(/e?s$/, '') === w.replace(/e?s$/, '')));
const exactly = (text, word, lang) => word.split(',').some(v => holds(tokens(text, lang), content(v, lang)));
// Another right word counts as right.
const alsoRight = (key, text, lang) => (WORDS[key]?.[HELP[lang].also] || []).find(([w]) => exactly(text, w, lang))?.[0];
// The wrong word you said, if it's one we know about. A longer phrase around the right word counts too ("la custodia policial"),
// and so does a small word that changes it ("el orden" for "la orden"). Saying the right word as well clears you.
function mixUp(key, text, lang) {
  if (!text || !WORDS[key]) return;
  const said = tokens(text, lang), whole = v => ` ${said.join(' ')} `.includes(` ${tokens(v, lang).join(' ')} `), right = [lang === 'es' ? term(key).es : term(key).en, ...(WORDS[key][HELP[lang].also] || []).map(([w]) => w)].flatMap(v => v.split(',')).map(v => v.trim());
  const inside = (small, big) => holds(content(big, lang), content(small, lang)), clear = right.some(v => exactly(text, v, lang));
  const wrong = v => right.some(r => inside(v, r)) ? whole(v) && !right.some(r => whole(r) && inside(v, r)) : exactly(text, v, lang) && (!clear || right.some(r => inside(r, v)));
  return [HELP[lang].avoid, HELP[lang].near].flatMap(k => WORDS[key][k] || []).filter(([w]) => w.split(',').some(v => wrong(v.trim()))).sort((a, b) => b[0].length - a[0].length)[0];
}

// How an answer on a card went: true, another right word, 'maybe' or false.
function cardMatch(c, text, lang) {
  if (mixUp(c.key, text, lang)) return false;
  const sure = termHeard(text, lang === 'en' ? c.en : c.es, lang); return sure === true || alsoRight(c.key, text, lang) || sure;
}

function wordHelp(key, lang, said) {
  const w = WORDS[key]; if (!w) return '';
  const other = lang === 'es' ? 'en' : 'es', wrong = mixUp(key, said, lang), item = l => ([word, note]) => `<li><b lang="${l}">${esc(word)}</b>${note ? ` ${esc(note)}` : ''}</li>`;
  const part = (name, list, l) => list?.length ? `<h4>${name}</h4><ul>${list.map(item(l)).join('')}</ul>` : '', both = l => [['You can also say', HELP[l].also], ['Close, but not the same', HELP[l].near], ['Avoid', HELP[l].avoid]].map(([name, k]) => part(name, w[k], l)).join('');
  const back = both(other);
  return `<div class="help">${wrong ? `<p class="mix">You said <b lang="${lang}">${esc(wrong[0])}</b>: ${esc(wrong[1])}.</p>` : ''}${both(lang)}${part('The opposite, or the other side', w.o, 'en')}${back ? `<details><summary>${other === 'en' ? 'In English' : 'In Spanish'}</summary>${back}</details>` : ''}</div>`;
}
// A list of terms you missed, each one opening its word help.
const termList = list => `<ul class="six">${list.map(t => t.key ? t : term(t)).map(t => `<li><b>${esc(t.en)}</b><span lang="es">${esc(t.es)}</span>${button('say', 'Hear it', 'small', t.es)}${WORDS[t.key] ? `<details class="more"><summary>Word help</summary>${wordHelp(t.key, 'es')}</details>` : ''}</li>`).join('')}</ul>`;

// Under a line you're marking: help for each detail you lost. Court terms get the full entry, other words their other right versions.
function lineHelp(id, i, parts, lost, lang, said) {
  const own = details(id, i), seen = new Set(), list = lost.map(k => ({ part: parts.find(p => p.k === k), key: own[k]?.term })).filter(({ part, key }) => part && (WORDS[key] || part.versions.length > 1) && !seen.has(key || part.k) && seen.add(key || part.k));
  return list.map(({ part, key }, n) => WORDS[key] ? `<details class="wordbox" ${n || lost.length > 2 ? '' : 'open'}><summary>${esc(term(key).en)}, <span lang="es">${esc(term(key).es)}</span></summary>${wordHelp(key, lang, said)}</details>`
    : `<p class="wordbox"><b lang="${lang}">${esc(part.text)}</b> You could also say ${part.versions.slice(1).map(v => `<b lang="${lang}">${esc(v)}</b>`).join(', ')}.</p>`).join('');
}
