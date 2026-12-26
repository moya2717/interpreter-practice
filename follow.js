// Follows you through a document while you say it in the other language. The two languages order their words differently and you may skip a phrase,
// so it looks for the phrases around your place. One further on has to be long, or come with another beside it, before your place moves there.
const NEXT = 3, AHEAD = 9, BEHIND = 5; // how far off a phrase may be, in phrases: any wording, a long one, and one you go back to
const keyOf = (w, lang) => w[0] === '#' ? w : lang === 'es' ? sound(root(w, lang)) : root(w, lang);

// The phrases of a document in order, each with its wordings ready to compare: as written, and with everyday words swapped for their group.
function phrases(n, lines, lang) {
  const kindsOf = v => { const all = tokens(v, lang); return [all, grouped(all, lang).out, grouped(all, lang, 1).out].map((words, kind) => ({ kind, reach: words.length + 3, need: [...new Set(words.filter(w => !FILLER[lang].has(w)).map(w => keyOf(w, lang)))] })).filter(w => w.need.length && (!w.kind || w.need.some(x => x[0] === '#'))); };
  const list = lines.flatMap(i => answerParts(lineOf(n, i).answer).filter(p => p.versions).sort((a, b) => a.k - b.k).map(p => ({ i, k: p.k, size: Math.min(...p.versions.map(v => tokens(v, lang).length)), ways: p.versions.flatMap(kindsOf) })));
  const often = {}; list.forEach(p => new Set(p.ways.flatMap(w => w.need)).forEach(w => often[w] = (often[w] || 0) + 1)); // "two" can be in three phrases, so it says little about where you are
  list.forEach(p => p.ways.forEach(w => w.weight = w.need.reduce((sum, x) => sum + (often[x] > 1 || x.length < 3 && !/[#\d]/.test(x) ? .5 : 1), 0))); return list;
}

// Where you are after these words: the next phrase to say, and for each phrase already heard, the number of the word it ended on.
function follow(said, list, lang) {
  const kinds = [{ out: said, from: said.map((_, i) => i) }, grouped(said, lang), grouped(said, lang, 1)].map(g => ({ from: g.from, keys: g.out.map(w => keyOf(w, lang)) })), ends = said.map(() => []);
  kinds.forEach(({ from, keys }, kind) => keys.forEach((_, j) => ends[(from[j + 1] ?? said.length) - 1][kind] = j)); // which word of each reading ends with this word of yours
  const reading = (p, at) => { // how much this word completes: a whole phrase, with its weight, or more than half of one
    let whole = 0, half = false;
    for (const { kind, need, reach, weight } of p.ways) { const j = at[kind], { keys } = kinds[kind]; if (j === undefined || !need.includes(keys[j])) continue; const last = keys.slice(Math.max(0, j + 1 - reach), j + 1), got = need.filter(x => last.includes(x)).length; if (got === need.length) whole = Math.max(whole, weight); else if (got / need.length > .5) half = true; }
    return { whole, half };
  };
  const heard = {}; let next = 0, far = [];
  said.forEach((_, j) => {
    for (let d = Math.max(0, next - BEHIND); d < list.length; d++) {
      if (d in heard) continue; const { whole, half } = reading(list[d], ends[j]), gap = d - next;
      if (whole && (gap <= 0 || gap < NEXT && whole >= 1 || gap < AHEAD && whole >= 2)) { heard[d] = j; next = Math.max(next, d + 1); far = []; }
      else if (whole >= 1) { const pair = far.find(f => f.d !== d && Math.abs(f.d - d) < 4 && j - f.j < 16); far.push({ d, j }); if (pair) { heard[d] = j; heard[pair.d] = pair.j; next = Math.max(d, pair.d) + 1; far = []; } }
      else if (half && (gap === 0 || gap === 1)) { next = d + 1; far = []; } // close enough to move on, not to count it
    }
  });
  return { next, heard };
}

// At the end: your words cut into the sentences of the document, each judged as strictly as any voice answer. "Own" says whether the sentence had a phrase of its own, or only borrowed a word from the next.
const sentences = (speech, n, lines, lang) => sorted(speech, lines.map(i => ({ n, i, row: i })), phrases(n, lines, lang).map(p => ({ ...p, row: p.i })), lang);
function sorted(speech, rows, list, lang) { // a row is one sentence, by its place in the round
  const words = speech.split(' '), place = wordPlaces(words, lang), { heard } = follow(tokens(speech, lang), list, lang), hits = Object.entries(heard).map(([d, end]) => ({ ...list[d], end, start: end - list[d].size + 1 }));
  const near = at => rows[at] ? answerParts(lineOf(rows[at].n, rows[at].i).answer).map(p => p.text).join('') : '';
  let done = 0; const upto = to => { const all = words.filter((_, w) => place[w] >= done && place[w] < to).join(' '); done = Math.max(done, to); return all; }; // for what's kept, each word goes to one sentence only
  return rows.map(({ n, i, row }, at) => {
    const own = hits.filter(h => h.row === row), from = Math.min(1 + Math.max(-1, ...hits.filter(h => h.row < row).map(h => h.end)), ...own.map(h => h.start)), to = Math.max(Math.min(words.length * 9, ...hits.filter(h => h.row > row).map(h => h.start)), ...own.map(h => h.end + 1));
    const said = words.filter((_, w) => place[w] >= from && place[w] < to).join(' '), last = Math.max(...list.filter(p => p.row === row).map(p => p.k)), full = own.some(h => h.k === last); // once the last phrase is there, the words after it belong to the next sentence
    return { n, i, row, said, kept: upto(full && at + 1 < rows.length ? Math.max(...own.map(h => h.end + 1)) : at + 1 < rows.length ? to : Infinity), own: own.length > 0, wrong: wrongFacts(said, lineOf(n, i), lang, `${near(at - 1)} | ${near(at + 1)}`), marks: judgeAll([said], answerParts(lineOf(n, i).answer), lang, details(n, i).map(d => d.term)).marks };
  });
}
// The phrases it can't vouch for, each with your words for its sentence, and any day, number or time that differs.
const unheard = all => all.flatMap(({ n, i, row, said, own, marks, wrong }) => [...Object.keys(marks).filter(k => marks[k] !== 'heard' || !own).map(k => ({ n, i, row, k: +k, words: said })), ...wrong.map(fact => ({ n, i, row, fact }))]);
