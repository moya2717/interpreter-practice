// Lays what you said along the right answer, word by word, so a mistake shows as the words that were off and nothing else.

// Every everyday phrase with a group of its own that starts at each word: how many words long it is, and which group.
const phrasesIn = (words, lang) => { const { first } = groupsOf(lang), roots = words.map(w => root(w, lang)); return roots.map((r, i) => (first.get(r) || []).filter(([t]) => t.every((x, n) => roots[i + n] === x)).map(([t, id]) => [t.length, id])); };
const minor = (w, lang) => FILLER[lang].has(w) || WHO[lang].has(w), weigh = (w, lang) => minor(w, lang) ? .25 : 1;
function fit(a, b, lang) { // the same word, or one that a phone could take for it
  if (a === b) return 1; if (minor(a, lang) || minor(b, lang)) return 0; return same(a, b, lang) ? .95 : near(a, b) || alike(a, b, lang) || Misheard.knows(b, a, lang) ? .5 : 0;
}
// The best way to lay the words along a line, where each detail may take any of its wordings. Gives back the pairs, and the wording each detail took.
function lay(said, parts, lang) {
  const mine = phrasesIn(said, lang), pair = (from, gain, p) => ({ score: from.score + gain + (from.end === p.j ? .1 : 0), end: p.j + p.b, from, p });
  let row = Array(said.length + 1).fill({ score: 0 });
  parts.forEach((part, n) => {
    const ways = (part.versions || [part.text]).map(v => {
      const words = tokens(v, lang), theirs = phrasesIn(words, lang), rows = [row];
      words.forEach((w, i) => {
        const now = []; said.concat('').forEach((_, j) => {
          let best = { ...rows[i][j], score: rows[i][j].score - weigh(w, lang) * .3 }; const take = x => { if (x.score > best.score) best = x; };
          if (j) { take(now[j - 1]); const f = fit(said[j - 1], w, lang); if (f) take(pair(rows[i][j - 1], f * weigh(w, lang), { n, i, a: 1, j: j - 1, b: 1, f })); }
          for (let a = 1; a <= i + 1; a++) for (const [size, id] of theirs[i + 1 - a]) if (size === a) for (let b = 1; b <= j; b++) if (mine[j - b].some(([m, other]) => m === b && other === id)) take(pair(rows[i + 1 - a][j - b], .9 * a, { n, i: i + 1 - a, a, j: j - b, b, f: .9 }));
          now.push(best);
        }); rows.push(now);
      }); return rows.at(-1);
    });
    row = row.map((_, j) => ways.map((end, v) => ({ ...end[j], v })).reduce((a, b) => b.score > a.score ? b : a)).map(x => part.versions ? { score: x.score, end: x.end, from: x, took: [n, x.v] } : x);
  });
  const pairs = [], took = {}; for (let at = row.at(-1); at; at = at.from) { if (at.p) pairs.unshift(at.p); if (at.took) took[at.took[0]] = at.took[1]; } return { pairs, took };
}

// Each piece of the line with its wording nearest to yours, the pairs that hold it, and how many of its words are missing. "Claimed" is every word of yours that has a place.
const solid = (words, lang) => words.filter(w => !minor(w, lang)).length;
function placed(said, parts, lang) {
  const claimed = new Set(), claim = f => { f.pairs.forEach(x => { for (let j = x.j; j < x.j + x.b; j++) claimed.add(j); }); return f; };
  const piece = (p, v, all) => {
    const need = tokens((p.versions || [p.text])[v], lang), held = all.reduce((sum, x) => sum + solid(need.slice(x.i, x.i + x.a), lang), 0);
    return p.versions && !held && (!all.length || solid(need, lang)) ? { p, v: 0, need: tokens(p.text, lang), pairs: [], short: solid(tokens(p.text, lang), lang) || 1 } : { p, v, need, pairs: all, short: solid(need, lang) - held };
  };
  const { pairs, took } = lay(said, parts, lang), line = parts.map((p, n) => claim(piece(p, took[n] || 0, pairs.filter(x => x.n === n))));
  line.forEach((f, n) => { // said in another order: looked for alone, among the words that have no place yet
    if (f.pairs.length || !f.p.versions) return; const alone = lay(said.map((w, j) => claimed.has(j) ? '' : w), [f.p], lang), found = piece(f.p, alone.took[0], alone.pairs);
    if (found.pairs.length && found.short <= solid(found.need, lang) / 2 && found.pairs.at(-1).j - found.pairs[0].j < found.need.length + 4) line[n] = claim(found);
  });
  return { line, claimed };
}
// Where a detail begins and ends in your words. A missing end takes in what stood there instead: about as many words as are missing, and none that has a place already.
function spanOf(n, { line, claimed }, said, lang) {
  const { need, pairs } = line[n], first = pairs[0], last = pairs.at(-1), firmly = f => f?.pairs.some(x => said.slice(x.j, x.j + x.b).some(w => !minor(w, lang)));
  const next = (step, ok) => { let m = n + step; while (line[m] && !ok(line[m])) m += step; return line[m]?.pairs; };
  const beside = step => { const near = next(step, f => f.pairs.length), sure = next(step, firmly); if (!near || near === sure) return near; const from = step < 0 ? sure ? sure.at(-1).j + sure.at(-1).b : 0 : near.at(-1).j, to = step < 0 ? near[0].j : sure ? sure[0].j : said.length; return solid(said.slice(from, to), lang) > 2 ? sure : near; }; // a small word far off says nothing about where you were
  const stretch = (j, step, gone) => { let left = solid(gone, lang), small = left ? 9 : gone.length; if (left && !line[n + step]?.short) left++; for (let w; (w = said[j + step]) && !claimed.has(j + step) && (NO[lang].has(w) || (minor(w, lang) ? small-- > 0 : left-- > 0)); j += step); return j; };
  let from, to; if (first) { from = stretch(first.j, -1, need.slice(0, first.i)); to = stretch(last.j + last.b - 1, 1, need.slice(last.i + last.a)) + 1; }
  else { const before = beside(-1)?.at(-1), after = beside(1)?.[0]; from = before ? before.j + before.b : 0; to = Math.max(from, after ? after.j : said.length); }
  const loose = j => !claimed.has(j) && FILLER[lang].has(said[j]) && !WHO[lang].has(said[j]) && !LEADS[lang].test(said[j]); while (from < to && loose(from)) from++; while (to > from && loose(to - 1)) to--;
  return { from, to };
}

// Two stretches of words that stand in the same place. Only small words that change nothing ("la" for "una") don't make them differ.
const HUMS = /^(u+m+|u+h+|e+h+|mm+)$/, clash = (a, b, lang) => { const who = all => all.map(w => WHO[lang].get(w)).filter(Boolean), [x, y] = [who(a), who(b)]; return x.length && y.length && !x.some(p => y.some(q => mixes(p, q))); };
const differ = (a, b, lang) => solid(a.filter(w => !HUMS.test(w)), lang) || solid(b, lang) || clash(a, b, lang);
// Words with the state of each token, as runs of text: [text, state].
function runsOf(text, states, lang, from = 0, to = states.length) {
  const words = text.split(' '), place = wordPlaces(words, lang), out = [], clean = w => w.replace(/[¿¡“”"]/g, '').replace(/[,;:?!.]+$/, m => /^[ap]\.m\.$/.test(w) ? m : ''); let done = from;
  words.forEach((w, n) => { if (place[n] < from || place[n] >= to) return; const own = states.slice(Math.min(done, place[n]), place[n] + 1), state = ['off', 'close'].find(s => own.includes(s)) || ''; done = place[n] + 1; if (states.gaps?.includes(place[n])) out.push(['', 'gap']); const last = out.at(-1); last && last[1] === state ? last[0] += ' ' + clean(w) : out.push([clean(w), state]); });
  if (states.gaps?.includes(to)) out.push(['', 'gap']); return out;
}
// For each detail: your words there and the wording nearest to them, both in runs. A run is fine (''), 'off', or 'close' when a phone could take one for the other. A 'gap' is where nothing was said.
function exact(text, parts, lang) {
  const said = tokens(text, lang), all = placed(said, parts, lang), spans = all.line.map((f, n) => f.p.versions && spanOf(n, all, said, lang)), out = {};
  all.line.forEach(({ p, v, need, pairs, short }, n) => {
    if (!p.versions) return; let { from, to } = spans[n], i = 0, j, held = pairs; const lost = !pairs.length, shared = lost && all.line.some((q, m) => m !== n && spans[m] && !q.pairs.length && spans[m].from === from && spans[m].to === to);
    if (lost) { const mine = said.slice(from, to), heard = solid(mine, lang); if (!heard || heard > short + 3) to = from; else held = lay(mine, [p], lang).pairs.map(x => ({ ...x, j: x.j + from })); } j = from; const mine = Object.assign(said.map(() => ''), { gaps: [] }), right = need.map(() => '');
    for (const x of [...held, { i: need.length, a: 0, j: to, b: 0 }]) {
      if (differ(said.slice(j, x.j), need.slice(i, x.i), lang)) { mine.fill('off', j, x.j); right.fill('off', i, x.i); if (j === x.j) mine.gaps.push(j); }
      if (x.f === .5) { mine.fill('close', x.j, x.j + x.b); right.fill('close', x.i, x.i + x.a); } i = x.i + x.a; j = x.j + x.b;
    }
    const mineRuns = from < to ? runsOf(text, mine, lang, from, to) : []; out[p.k] = { v, shared, said: mineRuns, right: runsOf(p.versions[v], right, lang), mine: bare(mineRuns.map(r => r[0]).filter(Boolean).join(' ')) };
  });
  return out;
}
