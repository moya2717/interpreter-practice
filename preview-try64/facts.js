// A day, a date, a number or a time changes the meaning even where the line has no detail to listen for, so a different one is caught anywhere in it.
// It only speaks up when one of the line's own is gone and another of the same kind stands in your words. One you left out, with nothing in its place, isn't called wrong.
const CALENDAR = (() => {
  const list = (kind, words) => words.split(' ').flatMap((w, n) => w.split('/').map(x => [x, `${kind} ${n}`]));
  return {
    en: new Map([...list('day', 'sunday/sundays monday/mondays tuesday/tuesdays wednesday/wednesdays thursday/thursdays friday/fridays saturday/saturdays yesterday today'), ...list('month', 'january february march april may june july august september october november december'), ...list('time', 'morning noon afternoon night/tonight/midnight')]),
    es: new Map([...list('day', 'domingo/domingos lunes martes miercoles jueves viernes sabado/sabados ayer hoy'), ...list('month', 'enero febrero marzo abril mayo junio julio agosto septiembre/setiembre octubre noviembre diciembre'), ...list('time', 'manana/madrugada mediodia tarde/tardes noche/noches/anoche/medianoche')]),
  };
})();
const ONLY_AFTER = { manana: /^(la|esta)$/, tarde: /^(la|esta|buena)$/, tardes: /^(las|buenas)$/ }; // "mañana" is also tomorrow, and "tarde" is also late
// Each one with its kind, its value in either language, and the words it was written in. "May" and "March" count in English only with a capital. A one is too often "a" to say anything.
function factsIn(text, lang) {
  const words = text.split(/\s+/).filter(Boolean), all = tokens(words.join(' '), lang), place = wordPlaces(words, lang);
  return all.flatMap((w, j) => {
    const value = /^\d+$/.test(w) ? w !== '1' && `number ${w}` : (!ONLY_AFTER[w] || ONLY_AFTER[w].test(all[j - 1])) && CALENDAR[lang].get(w); if (!value) return [];
    const wrote = words.filter((w, n) => place[n] === j && w !== '|').map(bare).join(' '); return lang === 'en' && /^(may|march)$/.test(wrote) ? [] : [{ kind: value.split(' ')[0], value, wrote }];
  });
}
// around: the answers right before and after, when your words may reach into them.
function wrongFacts(said, line, lang, around = '') {
  const parts = answerParts(line.answer), join = list => list.map(p => (p.versions || [p.text]).join(' | ')).join(' | '), mine = factsIn(said, lang), has = (list, f) => list.some(x => x.value === f.value);
  const own = factsIn(join(parts), lang), near = [...own, ...factsIn(around, lang)], source = factsIn(plain(line.text), lang === 'es' ? 'en' : 'es');
  const gone = factsIn(join(parts.filter(p => !p.versions)), lang).filter((f, n, all) => !has(mine, f) && !has(all.slice(0, n), f)), other = mine.filter((f, n, all) => !has(near, f) && !has(all.slice(0, n), f));
  const inDetail = kind => parts.some(p => p.versions?.every(v => (all => all.length && !all.some(f => has(mine, f)))(factsIn(v, lang).filter(f => f.kind === kind)))); // then the different one may stand for that detail, and it shows there
  return gone.flatMap(f => { const at = other.findIndex(x => x.kind === f.kind); if (at < 0 || inDetail(f.kind) || f.kind === 'time' && /evening/i.test(line.text)) return []; return [{ mine: other.splice(at, 1)[0].wrote, want: f.wrote, from: source.find(x => x.value === f.value)?.wrote || '' }]; });
}
const wrongRow = (f, lang, state, ask) => detailRow({ p: { text: f.want, versions: [f.want] }, x: { said: [[f.mine, 'off']], right: [[f.want, 'off']], mine: f.mine }, state, from: f.from, lang, ask });
const changed = r => !!(r.addedHere || r.wrong?.[r.lines[r.at]]?.length); // the line says something that nobody said
