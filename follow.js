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
  const taken = {}, whole = []; let next = 0, far = [];
  said.forEach((_, j) => {
    for (let d = 0; d < list.length; d++) {
      const { whole: size, half } = reading(list[d], ends[j]), gap = d - next; if (size) whole.push({ d, j, size }); if (gap < -BEHIND || d in taken) continue;
      if (size && (gap <= 0 || gap < NEXT && size >= 1 || gap < AHEAD && size >= 2)) { taken[d] = j; next = Math.max(next, d + 1); far = []; }
      else if (size >= 1) { const pair = far.find(f => f.d !== d && Math.abs(f.d - d) < 4 && j - f.j < 16); far.push({ d, j }); if (pair) { taken[d] = taken[pair.d] = j; next = Math.max(d, pair.d) + 1; far = []; } }
      else if (half && (gap === 0 || gap === 1)) { next = d + 1; far = []; } // close enough to move on, not to count it
    }
  });
  return { next, heard: inOrder(whole, list.length) };
}
// Which words stand for which phrase, over everything you said: the chain through the text, both going forward, that holds the most. So a speech that comes back to its opening can't pull you ahead for good.
// Then the phrases you said in another order, close to where they belong.
function inOrder(whole, of) {
  const best = Array(of); let end;
  for (let n = 0; n < whole.length;) {
    const now = []; for (const { j } = whole[n]; whole[n]?.j === j; n++) { const { d, size } = whole[n]; let from; for (let b = 0; b < d; b++) if (best[b] && (!from || best[b].sum + (b === d - 1) * .1 > from.sum + (from.d === d - 1) * .1)) from = best[b]; now.push({ d, j, from, sum: size + (from ? from.sum + (from.d === d - 1) * .1 : 0) }); }
    for (const x of now) { if (!best[x.d] || x.sum > best[x.d].sum) best[x.d] = x; if (!end || x.sum > end.sum) end = x; }
  }
  const heard = {}; for (let x = end; x; x = x.from) heard[x.d] = x.j; const chain = { ...heard }, used = new Set(Object.values(heard));
  for (const { d, j } of whole) { if (d in heard || used.has(j)) continue; let lo = -1, hi = Infinity; for (const c in chain) { if (c <= d - BEHIND) lo = Math.max(lo, chain[c]); if (c >= d + BEHIND) hi = Math.min(hi, chain[c]); } if (j > lo && j < hi) { heard[d] = j; used.add(j); } }
  return heard;
}

// At the end: your words cut into the sentences of the document, each judged as strictly as any voice answer. "Own" says whether the sentence had a phrase of its own, or only borrowed a word from the next.
const sentences = (speech, n, lines, lang) => sorted(speech, lines.map(i => ({ n, i, row: i })), phrases(n, lines, lang).map(p => ({ ...p, row: p.i })), lang);
function sorted(speech, rows, list, lang) { // a row is one sentence, by its place in the round
  const words = speech.split(' '), place = wordPlaces(words, lang), { heard } = follow(tokens(speech, lang), list, lang), found = Object.entries(heard).map(([d, end]) => ({ ...list[d], end, start: end - list[d].size + 1 }));
  const weigh = all => all.reduce((sum, p) => sum + Math.max(...p.ways.map(w => w.weight)), 0), hits = found.filter(h => { const own = found.filter(x => x.row === h.row); return weigh(own) >= 1 || own.length === list.filter(p => p.row === h.row).length; }); // a lone "no" or "two" can come from the line beside it, so it doesn't say you said this one
  const near = at => rows[at] ? answerParts(lineOf(rows[at].n, rows[at].i).answer).map(p => p.text).join('') : '';
  let done = 0; const upto = to => { const all = words.filter((_, w) => place[w] >= done && place[w] < to).join(' '); done = Math.max(done, to); return all; }; // for what's kept, each word goes to one sentence only
  return rows.map(({ n, i, row }, at) => {
    const own = hits.filter(h => h.row === row), from = Math.min(1 + Math.max(-1, ...hits.filter(h => h.row < row).map(h => h.end)), ...own.map(h => h.start)), to = Math.max(Math.min(words.length * 9, ...hits.filter(h => h.row > row).map(h => h.start)), ...own.map(h => h.end + 1));
    const said = words.filter((_, w) => place[w] >= from && place[w] < to).join(' '), last = Math.max(...list.filter(p => p.row === row).map(p => p.k)), full = own.some(h => h.k === last); // once the last phrase is there, the words after it belong to the next sentence
    const { marks } = judgeAll([said], answerParts(lineOf(n, i).answer), lang, details(n, i).map(d => d.term)), close = own.length ? countClose(said, n, i, lang, marks) : {};
    return { n, i, row, said, kept: upto(full && at + 1 < rows.length ? Math.max(...own.map(h => h.end + 1)) : at + 1 < rows.length ? to : Infinity), own: own.length > 0, close, wrong: wrongFacts(said, lineOf(n, i), lang, `${near(at - 1)} | ${near(at + 1)}`), marks };
  });
}
// The phrases it can't vouch for, each with your words for its sentence, any day, number or time that differs, and what counted because it sounds close, so you can take that back.
const unheard = all => all.flatMap(({ n, i, row, said, own, marks, wrong, close }) => [...Object.keys(marks).filter(k => marks[k] !== 'heard' || !own || close[k]).map(k => ({ n, i, row, k: +k, words: said, ...close[k] && { close: close[k], said: true } })), ...wrong.map(fact => ({ n, i, row, fact }))]);
