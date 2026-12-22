// Turns what you say into text with the phone's own speech recognition, then looks for the details in it.
// It only suggests marks. You have the last word, because one line has many right versions.
const Listen = {
  Api: window.SpeechRecognition || window.webkitSpeechRecognition, live: false, text: '',
  start(lang, { hear, done, fail }) {
    this.cancel(); Voice.hush(); session('play-and-record');
    let problem = '', over = false; const r = this.rec = new this.Api();
    const finish = () => { if (over) return; over = true; clearTimeout(this.wait); if (this.rec !== r) return; this.rec = null; this.live = false; this.text ? done(this.text) : fail(problem || 'no-speech'); };
    this.finish = finish; this.live = true; this.text = '';
    r.lang = lang === 'es' ? 'es-US' : 'en-US'; r.continuous = r.interimResults = true;
    r.onstart = () => clearTimeout(this.wait);
    r.onresult = e => { if (!over) hear(this.text = [...e.results].map(x => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim()); };
    r.onerror = e => { problem = e.error; if (problem !== 'no-speech') finish(); };
    r.onend = finish;
    this.wait = setTimeout(() => { problem = 'silent'; this.halt(r); finish(); }, 6000); // some home screen apps never start and never say so
    try { r.start(); } catch { problem = 'blocked'; finish(); }
  },
  halt(r) { try { r.abort(); } catch {} },
  stop() { try { this.rec?.stop(); } catch {} setTimeout(this.finish, 1500); }, // iPhones don't always report the end
  cancel() { const r = this.rec; this.rec = null; this.live = false; clearTimeout(this.wait); if (r) this.halt(r); },
};
const session = type => { if (navigator.audioSession) try { navigator.audioSession.type = type; } catch {} };

/* Finding the details ------------------------------------------------------ */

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
    .replace(/(\d),(?=\d{3})/g, '$1').replace(/\$(\d+)/g, '$1 dollars dolares').replace(/(\d+)(st|nd|rd|th)\b/g, '$1').match(/[a-z]+|\d+/g) || [];
  // "Dos mil trescientos" and "2,300" have to meet in the middle, so every number becomes digits.
  const out = [], value = NUMBERS[lang], isBig = w => w === 'thousand' || w === 'mil' || w === 'hundred' && lang === 'en'; let total = 0, cur = 0, open = false;
  const close = () => { if (open) out.push(String(total + cur)); total = cur = 0; open = false; };
  t.forEach((w, i) => {
    const v = value.get(w);
    if (isBig(w) && (open || w === 'mil')) { if (w === 'hundred') cur = (cur || 1) * 100; else { total += (cur || 1) * 1000; cur = 0; } open = true; }
    else if (v !== undefined) {
      const fits = !open || cur === 0 && total || cur % 100 === 0 && cur && v < 100 || cur % 100 >= 20 && cur % 10 === 0 && v < 10;
      if (!fits) close();
      cur += v; open = true;
    } else if (open && (w === 'y' || w === 'and') && value.has(t[i + 1]) && (w === 'and' ? cur % 100 === 0 : cur % 100 >= 30 && cur % 10 === 0 && value.get(t[i + 1]) < 10)) return;
    else { close(); out.push(w); }
  });
  close();
  return out;
}
const content = (text, lang) => { const all = tokens(text, lang), kept = all.filter(w => !FILLER[lang].has(w)); return kept.length ? kept : all; };
function alike(a, b) {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4 || /\d/.test(a + b)) return false;
  let n = 0; while (n < a.length && a[n] === b[n]) n++;
  return n >= Math.max(4, Math.min(a.length, b.length) - 2);
}
const share = (need, said) => need.filter(w => said.some(s => alike(w, s))).length / need.length;
const has = (said, versions, lang) => versions.some(v => { const need = content(v, lang); return share(need, said) >= (need.length > 2 ? .6 : 1); });

// The numbers of the details that weren't heard, counted the way the marks are.
const unheard = (text, details, lang) => { const said = tokens(text, lang); return details.filter(d => !has(said, d.versions, lang)).map(d => d.k); };
// "El fiscal o la fiscal de distrito" is right with either half, and "bail, bond" with either word.
function termHeard(text, term, lang) {
  const said = tokens(text, lang);
  return term.replace(/\([^)]*\)/g, '').split(',').some(v => {
    const need = content(v, lang).filter((w, i, all) => all.findIndex(x => alike(x, w)) === i);
    return share(need, said) >= (need.length > 3 ? .75 : 1);
  });
}
