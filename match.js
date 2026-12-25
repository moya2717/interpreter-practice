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
  en: new Set('the a an of to in on at for and or that it is are was were be i he she we they you my his her your me him with had have did do does by'.split(' ')),
  es: new Set('el la los las un una unos unas de del al a en y o u que se su sus le les lo me mi con por para es usted'.split(' ')),
};

function tokens(text, lang) {
  const t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'")
    .replace(/\bcan't/g, 'can not').replace(/\bwon't/g, 'will not').replace(/n't\b/g, ' not').replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'d\b/g, ' would').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will').replace(/'s\b/g, '')
    .replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d)\.(?=\d{3}\b)/g, lang === 'es' ? '$1' : '$1.').replace(/\$(\d+)/g, '$1 dollars dolares').replace(/(\d+)(st|nd|rd|th)\b/g, '$1').replace(/[.;:?!](?=\s)/g, ' | ').match(/[a-z]+|\d+|\|/g) || []; // a number never runs on past the end of a sentence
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
function find(said, words, lang, used = new Set(), span = tokens(words, lang).length) {
  const need = content(words, lang), reach = span + 3; let best = { sure: 0, at: -1, spots: [] };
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

// How each detail of a line came through, as its number and "heard", "lost" or "unsure". Also says if you added a "no".
function judge(text, parts, lang, terms = []) {
  const said = tokens(text, lang), sample = tokens(parts.map(p => p.text).join(''), lang), marks = {}, spot = {}, used = new Set(), numbers = [], count = words => words.filter(w => NO[lang].has(w)).length, times = (all, w) => all.filter(x => same(w, x, lang)).length; let nos = 0;
  for (const p of parts.filter(p => p.versions)) {
    const best = p.versions.map(v => ({ ...find(said, v, lang, used), v })).sort((a, b) => b.sure - a.sure || !!a.taken - !!b.taken)[0];
    // Not proof when the same words come up again in the line and you said them fewer times, or when they sat inside a phrase that means something else.
    const need = content(best.v, lang), fewer = need.every(w => times(sample, w) > Math.max(1, times(said, w))), inside = best.sure === 2 && terms[p.k] && mixUp(terms[p.k], text, lang);
    marks[p.k] = best.sure === 2 && !best.taken && !fewer && !inside ? 'heard' : (!inside && otherWord(terms[p.k], p, text, said, lang)) || (best.sure || saidLocally('', p.versions.join(' '), text, lang) ? 'unsure' : 'lost');
    spot[p.k] = marks[p.k] === 'heard' ? best.spots[0] : undefined;
    nos += best.sure === 2 ? count(tokens(best.v, lang)) : Math.max(...p.versions.map(v => count(tokens(v, lang))));
    if (best.sure === 2) { best.spots.forEach(s => used.add(s)); if (best.spots.length === 1 && /\d/.test(said[best.spots[0]])) numbers.push([p.k, best.spots[0]]); }
  }
  numbers.forEach(([k, at], i) => { if (i && at < numbers[i - 1][1]) marks[k] = marks[numbers[i - 1][0]] = 'unsure'; }); // two numbers that may have traded places
  // An English word where a lost detail should be: the phone misheard you, or you left it in English. Only you know which.
  if (lang === 'es') Object.keys(marks).forEach((k, i, all) => { if (marks[k] === 'lost') { const near = list => list.map(x => spot[x]).filter(at => at >= 0), from = Math.max(-1, ...near(all.slice(0, i))), to = Math.min(said.length, ...near(all.slice(i + 1))); if (said.slice(from + 1, to).some(w => ENGLISH.has(w))) marks[k] = 'unsure'; } });
  const extra = count(said) > nos + parts.filter(p => !p.versions).reduce((n, p) => n + count(tokens(p.text, lang)), 0);
  return { marks, extra };
}

// The phone's first guess sets the marks. A detail that only a lower guess holds is never "heard", just not sure.
function judgeAll(guesses, parts, lang, terms) {
  const [first, ...others] = guesses.map(g => judge(g, parts, lang, terms));
  for (const k in first.marks) if (first.marks[k] === 'lost' && others.some(o => o.marks[k] === 'heard')) first.marks[k] = 'unsure';
  return first;
}

// A term on a card: true, 'maybe' or false. "El fiscal o la fiscal de distrito" is right with either half, and "bail, bond" with either word.
function termHeard(text, term, lang) {
  const said = tokens(text, lang), sure = Math.max(...term.replace(/\([^)]*\)/g, '').split(',').map(v => {
    const once = content(v, lang).filter((w, i, all) => all.findIndex(x => same(x, w, lang)) === i); return find(said, once.join(' '), lang, undefined, tokens(v, lang).length).sure;
  }));
  return sure === 2 ? true : sure ? 'maybe' : false;
}
