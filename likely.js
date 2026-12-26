// The most likely words, for when your phone wrote something that sounds like the answer but isn't. It's only ever an offer, and it counts once you tap that you said it.
// A number, a "no", another court term, a known mix-up or the same word with another ending could be your own slip, so it never offers those.
const LIKELY = length => length < 8 ? .8 : .67, inSounds = (text, lang) => tokens(text, lang).map(w => ear(w, lang)).join('');
const TERMS = {}, isTerm = (w, lang) => (TERMS[lang] ||= new Set([...PLAN.sets.flatMap(s => s.terms).map(term => term[+(lang === 'es')]), ...Object.values(WORDS).flatMap(w => Object.values(HELP[lang]).flatMap(list => w[list] || [])).map(([w]) => w)].flatMap(text => content(text, lang)).map(w => root(w, lang)))).has(root(w, lang));
function apart(a, b) { // how many sounds have to change to get from one to the other
  let row = [...Array(b.length + 1).keys()]; for (const x of a) { let corner = row[0]++; [...b].forEach((y, j) => { const above = row[j + 1]; row[j + 1] = Math.min(corner + (x !== y), above + 1, row[j] + 1); corner = above; }); } return row[b.length];
}
function ownSlip(wrote, meant, key, lang) { const a = content(wrote, lang), b = content(meant, lang), off = a.filter(w => !b.some(x => same(w, x, lang))); return key && mixUp(key, wrote, lang) || (off.length ? off.every(w => isTerm(w, lang) || b.some(x => near(w, x))) : a.length === b.length); }
// For each detail that didn't come through: which of your words to swap, from "from" up to "to", and for what.
function likely(said, parts, lang, marks, terms = [], enough = LIKELY) {
  const open = parts.filter(p => p.versions && marks[p.k] !== 'heard' && !firm(p, lang)); if (!said || !open.length) return [];
  const words = said.split(' '), place = wordPlaces(words, lang), { spot } = judge(said, parts, lang), taken = new Set(Object.keys(marks).filter(k => marks[k] === 'heard').flatMap(k => spot[k] || [])), found = [];
  for (const p of open) {
    let best = { alike: 0 };
    for (const v of p.versions) {
      const goal = inSounds(v, lang), size = v.split(' ').length; if (goal.length < 4 || tokens(v, lang).some(w => /\d/.test(w) || NO[lang].has(w))) continue;
      for (let from = 0; from < words.length; from++) for (let to = from + 1; to <= Math.min(words.length, from + size + 2) && !taken.has(place[to - 1]); to++) {
        const wrote = words.slice(from, to).map(bare).join(' '), fixed = Misheard.fixed(wrote, lang), mine = inSounds(fixed, lang), alike = 1 - apart(mine, goal) / Math.max(mine.length, goal.length);
        if (alike > best.alike && alike >= enough(goal.length, p.k) && !/\d/.test(mine)) best = { k: p.k, alike, from, to, wrote, meant: bare(v), slip: fixed === wrote && ownSlip(wrote, v, terms[p.k], lang) };
      }
    }
    if (best.meant && !best.slip) found.push(best);
  }
  return found.sort((a, b) => b.alike - a.alike).filter((x, i, all) => !all.slice(0, i).some(y => x.from < y.to && y.from < x.to)); // one word can't have been two things
}
const didYouSay = ({ wrote, meant }, lang) => `Your phone wrote ${quoted(wrote, lang)}, and that sounds like ${quoted(meant, lang)}. Is that what you said?`;

// Close enough to count without asking, because an accent or some noise can change a word on its way in. Never when what the phone wrote is another real word: "muerta" isn't "puerta", and "cansado" isn't "casado".
// A name is the exception. A phone can't know how a name is spelled, so "Clara don" counts for Carla Dunn, unless it's closer to someone else in the case. Numbers, days, a "no", court terms and a verb that carries who it's done to, as in "quitártelo", are left to you.
function* bitsOf(word, of) { let h = 2166136261; for (const c of word) h = Math.imul(h ^ c.charCodeAt(0), 16777619); for (let n = 0; n < 5; n++) { h = Math.imul(h ^ h >>> 15, 0x5bd1e995 + n * 2); yield (h >>> 0) % of; } }
let realBits; const isReal = (w, lang) => { realBits ||= Uint8Array.from(atob(REAL), c => c.charCodeAt(0)); return [...bitsOf(`${lang} ${root(w, lang)}`, realBits.length * 8)].every(at => realBits[at >> 3] & 1 << (at & 7)); };
const WITH_WHO = /(r|ndo)((me|te|se|nos)(l[aeo]s?)?|l[aeo]s?)$/, alikeness = (a, b) => 1 - apart(a, b) / Math.max(a.length, b.length, 1), NAMED = length => length < 6 ? .8 : .6;
function closeEnough(said, parts, lang, marks, own, names = () => []) {
  const isName = k => own[k]?.kind === 'p'; if (!parts.some(p => p.versions && marks[p.k] !== 'heard')) return {};
  return Object.fromEntries(likely(said, parts, lang, marks, own.map(d => d.term), (length, k) => isName(k) ? Math.min(NAMED(length), LIKELY(length)) : LIKELY(length)).filter(({ k, wrote, meant }) => {
    const a = content(wrote, lang), b = content(meant, lang), off = a.filter(w => !b.some(x => same(w, x, lang))), left = b.filter(w => !a.some(x => same(w, x, lang))), heard = off.map(w => ear(w, lang)).join(''), goal = left.map(w => ear(w, lang)).join('');
    const name = isName(k) && left.every(w => meant.split(' ').some(x => /^\p{Lu}/u.test(x) && tokens(x, lang).includes(w))); // only the name itself: the "condado" in "condado de Alden" is a word like any other
    if (!off.length || !left.length || off.some(w => CALENDAR[lang].has(w)) || off.some(w => WITH_WHO.test(w)) || heard[0] !== goal[0] && !name) return false;
    if (!name) return !off.some(w => isReal(w, lang)) && alikeness(heard, goal) >= LIKELY(goal.length);
    return alikeness(heard, goal) >= NAMED(goal.length) && !names().some(n => alikeness(inSounds(wrote, lang), inSounds(n, lang)) > alikeness(inSounds(wrote, lang), inSounds(meant, lang)));
  }).map(({ k, wrote, meant }) => [k, { wrote, meant }]));
}
const namesIn = (n, lang) => [...new Set(Object.entries(scriptOf(n)?.answers || {}).flatMap(([i, answer]) => scriptOf(n).lines[i]?.[0] === (lang === 'es' ? 'Q' : 'A') ? answerParts(answer).filter(p => p.versions && details(n, i)[p.k]?.kind === 'p').map(p => p.text) : []))];
// Puts them among the marks, and says which ones, so what the phone wrote shows beside what it counted for and you can take it back.
function countClose(said, n, i, lang, marks) { const close = closeEnough(said, answerParts(lineOf(n, i).answer), lang, marks, details(n, i), () => namesIn(n, lang)); for (const k in close) marks[k] = 'heard'; return close; }
const countedFor = ({ wrote, meant }, lang) => `${quoted(wrote, lang)} sounds like ${quoted(meant, lang)}, so I counted it.`;
