// Looks for each detail of a line in what you said. One line has many right versions, so there are three answers:
// heard, lost, or not sure. "Not sure" is left for you to decide, and you can change every mark.
const NUMBERS = (() => {
  const list = (text, from, step = 1) => text.split(' ').map((w, i) => w.split('/').map(x => [x, from + i * step])).flat();
  return {
    en: new Map([...list('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen', 0), ...list('twenty thirty forty fifty sixty seventy eighty ninety', 20, 10),
      ...list('first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth', 1)]),
    es: new Map([...list('cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno/veintiun veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve', 0),
      ...list('treinta cuarenta cincuenta sesenta setenta ochenta noventa', 30, 10), ...list('cien/ciento doscientos/doscientas trescientos/trescientas cuatrocientos/cuatrocientas quinientos/quinientas seiscientos/seiscientas setecientos/setecientas ochocientos/ochocientas novecientos/novecientas', 100, 100)]),
  };
})();
const FILLER = {
  en: new Set('the a an of to in on at for and or that it is are was were be i he she we they you my his her your me him with had have has did do does by'.split(' ')),
  es: new Set('el la los las un una unos unas de del al a en y o u que se su sus le les lo me mi con por para es usted'.split(' ')),
};

function tokens(text, lang) {
  const t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'")
    .replace(/\bcan't/g, 'can not').replace(/\bwon't/g, 'will not').replace(/n't\b/g, ' not').replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'d\b/g, ' would').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will').replace(/'s\b/g, '')
    .replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d):00\b/g, '$1').replace(/(\d)\.(?=\d{3}\b)/g, lang === 'es' ? '$1' : '$1.').replace(/\$(\d+)/g, '$1 dollars dolares').replace(/(\d+)(st|nd|rd|th)\b/g, '$1').replace(/[.;:?!](?=\s)/g, ' | ').match(/[a-z]+|\d+|\|/g) || []; // a number never runs on past the end of a sentence
  // "Dos mil trescientos" and "2,300" have to meet in the middle, so every number becomes digits.
  const out = [], value = NUMBERS[lang], isBig = w => w === 'thousand' || w === 'mil' || w === 'hundred' && lang === 'en'; let total = 0, cur = 0, open = false;
  const close = () => { if (open) out.push(String(total + cur)); total = cur = 0; open = false; };
  t.forEach((w, i) => {
    const v = value.get(w) ?? (lang === 'es' && open && t[i - 1] === 'y' && /^una?$/.test(w) ? 1 : undefined); // treinta y un años
    if (isBig(w) && (open || w === 'mil')) { if (w === 'hundred') cur = (cur || 1) * 100; else { total += (cur || 1) * 1000; cur = 0; } open = true; }
    else if (v !== undefined) {
      const fits = !open || cur === 0 && total || cur % 100 === 0 && cur && v < 100 || cur % 100 >= 20 && cur % 10 === 0 && v < 10;
      if (!fits) close();
      cur += v; open = true;
    } else if (open && (w === 'y' || w === 'and') && (value.has(t[i + 1]) || /^una?$/.test(t[i + 1])) && (w === 'and' ? cur % 100 === 0 : cur % 100 >= 30 && cur % 10 === 0 && (value.get(t[i + 1]) ?? 1) < 10)) return;
    else { close(); if (w !== '|') out.push(w); }
  });
  close();
  return out;
}
const content = (text, lang) => { const all = tokens(text, lang), kept = all.filter(w => !FILLER[lang].has(w)); return kept.length ? kept : all; };

const NO = { en: new Set('no not never nobody none nothing neither nor without cannot hardly barely'.split(' ')), es: new Set('no nunca jamas nadie nada ni ninguno ninguna ningun sin tampoco apenas'.split(' ')) };
const TWINS = [['council', 'counsel'], ['minor', 'miner'], ['cite', 'sight', 'site'], ['their', 'there'], ['hour', 'our'], ['break', 'brake'], ['waive', 'wave'], ['bail', 'bale'], ['court', 'quart']]; // your phone can't hear the difference
const root = (w, lang) => w.length < 5 || /\d/.test(w) ? w : lang === 'en' ? w.replace(/(ing|ed|es|s|e)$/, '') : w.replace(/(es|s)$/, '').replace(/[aoe]$/, '');
// Spanish spelled the way it sounds in Latin America, so "abrazar" and "abrasar" meet, as they do in the ear.
const sound = w => w.replace(/qu(?=[ei])/g, 'k').replace(/c(?=[ei])|z/g, 's').replace(/c/g, 'k').replace(/v/g, 'b').replace(/ll/g, 'y').replace(/h/g, '');
const same = (a, b, lang) => a === b || root(a, lang) === root(b, lang) || lang === 'es' && sound(root(a, lang)) === sound(root(b, lang));
// How a word comes across when a phone has to guess it, with the sounds that a Spanish accent brings closer in English ("live" and "leave", "ship" and "chip").
const ACCENT = [[/^kn/, 'n'], [/^wr/, 'r'], [/igh/g, 'ai'], [/gh/g, ''], [/ph/g, 'f'], [/tch|sh|ch/g, 'x'], [/dge|^y|j/g, 'y'], [/th/g, 't'], [/v/g, 'b'], [/z|c(?=[eiy])/g, 's'], [/ck|c|q/g, 'k'], [/(?<=.)e$/, ''], [/ea|ee|ie/g, 'i'], [/ai|ay/g, 'e'], [/a/g, 'e'], [/oo|ou|ow/g, 'u'], [/(.)\1/g, '$1'], [/d$/, 't'], [/g$/, 'k']];
const HEARD = new Map(), ear = (w, lang) => { const id = lang + w; if (!HEARD.has(id)) HEARD.set(id, lang === 'es' ? sound(w).replace(/(.)\1/g, '$1') : ACCENT.reduce((x, [from, to]) => x.replace(from, to), w)); return HEARD.get(id); };
function numbersAlike(a, b, lang) { // thirteen and thirty, sesenta y setenta, dos y doce
  const [x, y] = [+a, +b].sort((p, q) => p - q); return lang === 'en' ? x > 12 && x < 20 && y === (x - 10) * 10 : x >= 60 && x < 70 && y === x + 10 || (x === 2 || x === 3) && y === x + 10;
}
function alike(a, b, lang) { // at most one sound apart
  if (/^\d+ \d+$/.test(a + ' ' + b)) return numbersAlike(a, b, lang);
  if (Math.min(a.length, b.length) < 3 || Math.abs(a.length - b.length) > 3 || /\d/.test(a + b)) return false;
  const x = ear(a, lang), y = ear(b, lang); if (x === y) return true;
  let i = 0, j = 0; while (i < x.length && x[i] === y[i]) i++; while (j < Math.min(x.length, y.length) - i && x.at(-1 - j) === y.at(-1 - j)) j++;
  return Math.min(x.length, y.length) > 3 && Math.max(x.length, y.length) - i - j < 2;
}
function near(a, b) { // the same beginning, as in "declaró" and "declarar", or "demandado" and "demandante", so it proves nothing
  if (TWINS.some(t => t.includes(a) && t.includes(b))) return true;
  if (a.length < 4 || b.length < 4 || /\d/.test(a + b)) return false;
  let n = 0; while (n < a.length && a[n] === b[n]) n++;
  return n >= Math.max(4, Math.min(a.length, b.length) - 3);
}

// Looks for one wording in the words you said, all of it close together. Gives back how sure it is and where it was.
function find(said, words, lang, used = new Set(), span = tokens(words, lang).length, exact) {
  const need = exact ? exact.filter(w => !FILLER[lang].has(w)) : content(words, lang), reach = span + 3; let best = { sure: 0, at: -1, spots: [] };
  for (let i = 0; i < said.length; i++) {
    const spots = [], close = [], where = [];
    for (const w of need) {
      let k = -1, loose = -1; for (let j = i; j < Math.min(said.length, i + reach); j++) if (!spots.includes(j)) { if (k < 0 && same(w, said[j], lang) && (w === said[j] || lang === 'en' || !ENGLISH.has(said[j]))) k = j; if (loose < 0 && (near(w, said[j]) || alike(w, said[j], lang) || Misheard.knows(w, said[j], lang))) loose = j; } where.push(k); if (k >= 0) spots.push(k); else if (loose >= 0) close.push(loose); else if (NO[lang].has(w) || /\d/.test(w)) close.push(NaN);
    }
    // A "no" belongs right before its word: "se declara culpable. No..." isn't "no culpable".
    const stray = need.some((w, n) => NO[lang].has(w) && where[n] >= 0 && where[n + 1] >= 0 && (where[n + 1] < where[n] || where[n + 1] - where[n] > 3));
    const broken = stray || close.some(Number.isNaN), sure = broken ? 0 : spots.length === need.length ? 2 : (spots.length + close.length) / need.length >= .6 && (need.length > 1 || close.length) ? 1 : 0;
    const taken = spots.some(s => used.has(s)); // the same "no" can't count twice
    if (sure > best.sure || sure === best.sure && sure && best.taken && !taken) best = { sure, at: i, spots, taken };
    if (best.sure === 2 && !best.taken) break;
  }
  return best;
}

// Another right word for the court term in a detail ("orden de allanamiento" for "orden de registro"). It counts when the detail is only that term. With more words around it, you decide.
function otherWord(key, p, text, said, lang) {
  const list = key && !/^trap/.test(key) && WORDS[key]?.[HELP[lang].also]; if (!list || !list.some(([w]) => w.split(',').some(v => find(said, v, lang).sure === 2)) || mixUp(key, text, lang)) return;
  const own = content(lang === 'es' ? term(key).es : term(key).en, lang); return content(p.text, lang).every(w => own.some(o => same(w, o, lang))) ? 'heard' : 'unsure';
}

// The same text with everyday words swapped for the number of their group ("carro" and "coche" both become "#12"), so any of them meets any other.
// Longer phrases go first; with longest = 1 only single words count, so "skinny man" also meets "thin guy".
// "from" says which word of the original each one came from.
const GROUPS = {};
function groupsOf(lang) {
  if (GROUPS[lang]) return GROUPS[lang]; const all = GROUPS[lang] = { first: new Map(), lists: SAME[lang].split('\n').filter(Boolean).map(g => g.split('|')) };
  all.lists.forEach((g, n) => g.forEach(w => { const t = tokens(w, lang).map(x => root(x, lang)); if (!all.first.has(t[0])) all.first.set(t[0], []); all.first.get(t[0]).push([t, n]); }));
  all.first.forEach(list => list.sort((a, b) => b[0].length - a[0].length)); return all;
}
function grouped(words, lang, longest = 9) {
  const { first } = groupsOf(lang), roots = words.map(w => root(w, lang)), out = [], from = [];
  for (let i = 0; i < words.length;) { const hit = first.get(roots[i])?.find(([t]) => t.length <= longest && t.every((x, n) => roots[i + n] === x)); from.push(i); if (hit) { out.push('#' + hit[1]); i += hit[0].length; } else out.push(words[i++]); }
  return { out, from };
}

// Whose it is, and who did it: "my" for "his" changes the answer, but it's too small a word to look for by itself.
const WHO = (() => { const list = o => new Map(Object.entries(o).flatMap(([who, words]) => words.split(' ').map(w => [w, who]))); return {
  en: list({ I: 'my mine me i myself', you: 'your yours you yourself', he: 'his him he himself', she: 'her hers she herself', we: 'our ours us we', they: 'their theirs them they' }),
  es: list({ I: 'mi mis me yo mio mia conmigo', you: 'su sus tu tus te le les suyo suya usted ustedes', we: 'nuestro nuestra nuestros nuestras nos nosotros' }) }; })();
const people = new Set(['he', 'she', 'they']), mixes = (a, b) => a === b || (a === 'they' || b === 'they') && people.has(a) && people.has(b);
// Each small word next to a word you did say, compared with the small word next to it in the line. Gives back the pair that differs.
function whoSwap(said, version, others, lang, before = [], after = []) {
  const who = WHO[lang], small = w => FILLER[lang].has(w) || who.has(w);
  const beside = (all, i, step, skip = 0) => { for (let n = i + step, far = 0; n >= 0 && n < all.length && far < 4; n += step, far++) { if (who.has(all[n])) return who.get(all[n]) && all[n]; if (!small(all[n]) && skip-- <= 0) return; } };
  const alike = (a, b) => same(a, b, lang) || a !== b && grouped([a], lang, 1).out[0] === grouped([b], lang, 1).out[0]; // "his kids" still meets "my children"
  const lines = [version, ...others.filter(v => v !== version)].map(v => [...before, ...tokens(v, lang), ...after]), line = lines[0], end = line.length - after.length;
  for (let i = before.length; i < end; i++) if (!small(line[i])) for (const step of [-1, 1]) {
    const mine = beside(line, i, step); if (!mine) continue;
    const fine = lines.flatMap(l => l.map((w, j) => alike(w, line[i]) && beside(l, j, step)).filter(Boolean)), heard = said.map((x, j) => alike(line[i], x) ? j : -1).filter(j => j >= 0).map(j => beside(said, j, step, step < 0 ? 1 : 0));
    if (heard.length && heard.every(x => x && !fine.some(f => mixes(who.get(f), who.get(x))))) return [heard[0], mine];
  }
}

// How each detail of a line came through, as its number and "heard", "lost" or "unsure", and where in your words it was. Also says if you added a "no", or swapped a "my" and a "his".
function judge(text, parts, lang, terms = []) {
  const said = tokens(text, lang), sayings = [9, 1].map(longest => grouped(said, lang, longest)), sample = tokens(parts.map(p => p.text).join(''), lang), marks = {}, spot = {}, swaps = {}, used = new Set(), numbers = [], count = words => words.filter(w => NO[lang].has(w)).length, times = (all, w) => all.filter(x => same(w, x, lang)).length; let nos = 0;
  const near = (i, end) => { const p = parts[i]; return p && !p.versions ? tokens(p.text.split(/[.;:?!]/).at(end), lang) : []; }; // the words of the line right around a detail, up to the end of the sentence
  for (const p of parts.filter(p => p.versions)) {
    let best = p.versions.map(v => ({ ...find(said, v, lang, used), v })).sort((a, b) => b.sure - a.sure || !!a.taken - !!b.taken)[0];
    // Another everyday word for it. Court terms have their own list, and numbers have no other word.
    if (best.sure < 2 && !terms[p.k]) for (const v of p.versions) for (const n of [0, 1]) { const mixed = sayings[n], g = grouped(tokens(v, lang), lang, [9, 1][n]).out; if (best.sure === 2 || !g.some(w => w[0] === '#')) continue; const hit = find(mixed.out, v, lang, new Set(), g.length, g); if (hit.sure > best.sure) best = { ...hit, v, spots: hit.spots.flatMap(s => { const end = mixed.from[s + 1] ?? said.length; return Array.from({ length: end - mixed.from[s] }, (_, j) => mixed.from[s] + j); }), at: mixed.from[hit.at], taken: hit.spots.some(s => used.has(mixed.from[s])) };}
    // Not proof when the same words come up again in the line and you said them fewer times, or when they sat inside a phrase that means something else, unless the line has that phrase too.
    const need = content(best.v, lang), fewer = need.every(w => times(sample, w) > Math.max(1, times(said, w))), trap = best.sure === 2 && terms[p.k] && mixUp(terms[p.k], text, lang), inside = trap && trap !== mixUp(terms[p.k], parts.map(p => p.text).join(''), lang);
    marks[p.k] = best.sure === 2 && !best.taken && !fewer && !inside ? 'heard' : (!inside && otherWord(terms[p.k], p, text, said, lang)) || (best.sure || saidLocally('', p.versions.join(' '), text, lang) ? 'unsure' : 'lost');
    if (marks[p.k] === 'heard') { const swap = whoSwap(said, best.v, p.versions, lang, near(parts.indexOf(p) - 1, -1).slice(-3), near(parts.indexOf(p) + 1, 0).slice(0, 2)); if (swap) { swaps[p.k] = swap; marks[p.k] = 'unsure'; } }
    if (best.sure) spot[p.k] = best.spots;
    nos += best.sure === 2 ? count(tokens(best.v, lang)) : Math.max(...p.versions.map(v => count(tokens(v, lang))));
    if (best.sure === 2) { best.spots.forEach(s => used.add(s)); if (best.spots.length === 1 && /\d/.test(said[best.spots[0]])) numbers.push([p.k, best.spots[0]]); }
  }
  numbers.forEach(([k, at], i) => { if (i && at < numbers[i - 1][1]) marks[k] = marks[numbers[i - 1][0]] = 'unsure'; }); // two numbers that may have traded places
  // An English word where a lost detail should be: the phone misheard you, or you left it in English. Only you know which.
  if (lang === 'es') Object.keys(marks).forEach(k => { if (marks[k] === 'lost' && gap(k, marks, spot, said).some(w => ENGLISH.has(said[w]))) marks[k] = 'unsure'; });
  const extra = count(said) > nos + parts.filter(p => !p.versions).reduce((n, p) => n + count(tokens(p.text, lang)), 0);
  return { marks, extra, spot, swaps };
}
// The words between the details around a lost one: what you said in its place.
function gap(k, marks, spot, said) {
  const all = Object.keys(marks), i = all.indexOf(String(k)), sure = j => marks[j] === 'heard' && spot[j]?.length, before = all.slice(0, i).filter(sure).pop(), after = all.slice(i + 1).find(sure);
  const from = before === undefined ? 0 : Math.max(...spot[before]) + 1, to = after === undefined ? said.length : Math.min(...spot[after]); return said.map((_, n) => n).slice(from, Math.max(from, to));
}

// A number or a "no" has no other wording.
const firm = (p, lang) => p.versions.every(v => tokens(v, lang).some(w => /\d/.test(w) || NO[lang].has(w)));

// The phone's first guess sets the marks. A detail that only a lower guess holds is never "heard", just not sure.
// Once you've confirmed the risky words, a different number or a "my" for a "his" is a real loss, whatever else the phone guessed.
function judgeAll(guesses, parts, lang, terms, sure) {
  const [first, ...others] = guesses.map(g => judge(g, parts, lang, terms)), said = tokens(guesses[0], lang), { marks, swaps } = first;
  for (const p of parts.filter(p => p.versions)) {
    const k = p.k, need = p.versions.map(v => tokens(v, lang)), other = sure && need.every(v => v.some(w => /\d/.test(w) && !said.includes(w)) && said.some(w => /\d/.test(w) && !v.includes(w)));
    if (marks[k] === 'lost' && !other && others.some(o => o.marks[k] === 'heard')) marks[k] = 'unsure';
    if (sure && marks[k] === 'unsure' && (other || swaps[k]?.some(w => WHO[lang].get(w) === 'I'))) marks[k] = 'lost';
    if (marks[k] !== 'heard' && Mine.has(p, said, lang)) marks[k] = 'heard';
  }
  return first;
}

// A term on a card: true, 'maybe' or false. "El fiscal o la fiscal de distrito" is right with either half, and "bail, bond" with either word.
function termHeard(text, term, lang) {
  const said = tokens(text, lang), sure = Math.max(...term.replace(/\([^)]*\)/g, '').split(',').map(v => {
    const once = content(v, lang).filter((w, i, all) => all.findIndex(x => same(x, w, lang)) === i); return find(said, once.join(' '), lang, undefined, tokens(v, lang).length).sure;
  }));
  return sure === 2 ? true : sure ? 'maybe' : false;
}
