// The most likely words, for when your phone wrote something that sounds like the answer but isn't. It's only ever an offer, and it counts once you tap that you said it.
// A number, a "no", another court term, a known mix-up or the same word with another ending could be your own slip, so it never offers those.
const LIKELY = length => length < 8 ? .8 : .67, inSounds = (text, lang) => tokens(text, lang).map(w => ear(w, lang)).join('');
const TERMS = {}, isTerm = (w, lang) => (TERMS[lang] ||= new Set([...PLAN.sets.flatMap(s => s.terms).map(term => term[+(lang === 'es')]), ...Object.values(WORDS).flatMap(w => Object.values(HELP[lang]).flatMap(list => w[list] || [])).map(([w]) => w)].flatMap(text => content(text, lang)).map(w => root(w, lang)))).has(root(w, lang));
function apart(a, b) { // how many sounds have to change to get from one to the other
  let row = [...Array(b.length + 1).keys()]; for (const x of a) { let corner = row[0]++; [...b].forEach((y, j) => { const above = row[j + 1]; row[j + 1] = Math.min(corner + (x !== y), above + 1, row[j] + 1); corner = above; }); } return row[b.length];
}
function ownSlip(wrote, meant, key, lang) { const a = content(wrote, lang), b = content(meant, lang), off = a.filter(w => !b.some(x => same(w, x, lang))); return key && mixUp(key, wrote, lang) || (off.length ? off.every(w => isTerm(w, lang) || b.some(x => near(w, x))) : a.length === b.length); }
// For each detail that didn't come through: which of your words to swap, from "from" up to "to", and for what.
function likely(said, parts, lang, marks, terms = []) {
  const open = parts.filter(p => p.versions && marks[p.k] !== 'heard' && !firm(p, lang)); if (!said || !open.length) return [];
  const words = said.split(' '), place = wordPlaces(words, lang), { spot } = judge(said, parts, lang), taken = new Set(Object.keys(marks).filter(k => marks[k] === 'heard').flatMap(k => spot[k] || [])), found = [];
  for (const p of open) {
    let best = { alike: 0 };
    for (const v of p.versions) {
      const goal = inSounds(v, lang), size = v.split(' ').length; if (goal.length < 4 || tokens(v, lang).some(w => /\d/.test(w) || NO[lang].has(w))) continue;
      for (let from = 0; from < words.length; from++) for (let to = from + 1; to <= Math.min(words.length, from + size + 2) && !taken.has(place[to - 1]); to++) {
        const wrote = words.slice(from, to).map(bare).join(' '), fixed = Misheard.fixed(wrote, lang), mine = inSounds(fixed, lang), alike = 1 - apart(mine, goal) / Math.max(mine.length, goal.length);
        if (alike > best.alike && alike >= LIKELY(goal.length) && !/\d/.test(mine)) best = { k: p.k, alike, from, to, wrote, meant: bare(v), slip: fixed === wrote && ownSlip(wrote, v, terms[p.k], lang) };
      }
    }
    if (best.meant && !best.slip) found.push(best);
  }
  return found.sort((a, b) => b.alike - a.alike).filter((x, i, all) => !all.slice(0, i).some(y => x.from < y.to && y.from < x.to)); // one word can't have been two things
}
const didYouSay = ({ wrote, meant }, lang) => `Your phone wrote ${quoted(wrote, lang)}, and that sounds like ${quoted(meant, lang)}. Is that what you said?`;
