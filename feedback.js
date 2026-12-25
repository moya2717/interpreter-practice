// After a voice answer: your words beside the right ones, detail by detail. A synonym counts, and a miss shows the answer and other ways to say it.
// Every answer also stays on this phone for a while, so a wrong mark can be copied to Claude with the line it belongs to.

// Which of your words each piece of the marked text came from, so "2,300" can point back at "dos mil trescientos".
function wordPlaces(words, lang) { return words.map((_, n) => tokens(words.slice(0, n + 1).join(' '), lang).length - 1); }

// Words that change the meaning when a phone gets them wrong: every "no", every number, and whose something is.
const OWNERS = { en: /^(my|your|his|her|our|their)$/, es: /^(mis?|sus?|tus?|nuestr[oa]s?)$/ };
function risky(text, lang) {
  const words = text.split(' '), all = tokens(text, lang), place = wordPlaces(words, lang), out = [];
  words.forEach((w, n) => { const own = tokens(w, lang), number = /^\d+$/.test(all[place[n]] || '') && own.some(t => /\d/.test(t)); if (number || own.some(t => NO[lang].has(t) || OWNERS[lang].test(t))) { const last = out.at(-1); number && last?.number && last.at.at(-1) === n - 1 && place[n - 1] === place[n] ? last.at.push(n) : out.push({ at: [n], number }); } });
  return out.map(x => ({ ...x, text: x.at.map(n => bare(words[n])).join(' ') }));
}
const unique = list => [...new Set(list.map(w => w.toLowerCase()))];
function confirmRisky(r) { // one tap for all of them, so a game keeps its pace
  const list = unique(risky(r.said, wants(r)).map(x => x.text));
  return { ask: list.length ? `<p class="risky">Check ${list.length === 1 ? 'this one' : 'these'} first: ${list.map(w => `<b>${esc(w)}</b>`).join(', ')}.</p>` : '', yes: list.length > 1 ? `All ${list.length} are right` : 'That’s right' };
}

// Other everyday ways to say a detail: the ones for the whole phrase, or the ones for a word in it.
function otherWays(p, lang) {
  const { lists } = groupsOf(lang), id = v => { const g = grouped(tokens(v, lang), lang).out; return g.length === 1 && g[0][0] === '#' ? +g[0].slice(1) : -1; }, plainer = w => tokens(w, lang).join(' '), own = new Set(p.versions.map(plainer));
  const whole = p.versions.map(id).filter(n => n >= 0).flatMap(n => lists[n]), more = [...p.versions.slice(1), ...whole.filter(w => !own.has(plainer(w)))].filter((w, n, all) => all.findIndex(x => plainer(x) === plainer(w)) === n).slice(0, 4); if (whole.length) return { more, words: [] };
  const words = tokens(p.text, lang), { out, from } = grouped(words, lang), raw = p.text.split(' '), place = wordPlaces(raw, lang);
  return { more, words: out.map((w, n) => w[0] === '#' && [raw.filter((_, i) => place[i] >= from[n] && place[i] < (from[n + 1] ?? words.length)).map(bare).join(' '), lists[+w.slice(1)]]).filter(Boolean).map(([w, all]) => [w, all.filter(x => plainer(x) !== plainer(w) && !p.versions.some(v => plainer(v).includes(plainer(x)))).slice(0, 3)]).filter(([w, all]) => w && all.length).slice(0, 2) };
}
const core = (text, lang) => content(text, lang).join(' '), quoted = (w, lang) => `<b lang="${lang}">${esc(w)}</b>`, listOf = (all, lang) => all.map(w => quoted(w, lang)).join(', ');

const LEADS = { en: /^(the|an?|my|your|his|her|our|their)$/, es: /^(el|la|los|las|una?|unos|unas|mis?|sus?|tus?|al|del)$/ };
// What you said where a detail belongs: the words that matched it, or what stood in its place, without the words of the line around it.
function yourWords(r, parts, k, lang) {
  const words = r.said.split(' '), said = tokens(r.said, lang), place = wordPlaces(words, lang), spots = r.spot?.[k], small = n => FILLER[lang].has(said[n]) || WHO[lang].has(said[n]), heard = r.marked[k] === 'heard';
  let from, to; if (heard && spots?.length) { from = Math.min(...spots); to = Math.max(...spots) + 1; if (from && LEADS[lang].test(said[from - 1])) from--; }
  else {
    // Bounded by every detail you got near, or only by the ones you got right when those are out of order. Beside another miss, your own half-match is the better guess.
    const near = Object.fromEntries(Object.keys(r.marked).map(j => [j, r.spot?.[j]?.length ? 'heard' : 'lost'])), open = +k > 0 && near[k - 1] === 'lost' && spots?.length ? spots : gap(k, near, r.spot || {}, said), at = open.length ? open : gap(k, r.marked, r.spot || {}, said), i = parts.findIndex(p => p.k === k), line = (p, detail) => p && (!p.versions || detail) ? tokens(p.text, lang) : [], before = line(parts[i - 1]), after = line(parts[i + 1]), next = new Set([...after, ...line(parts[i + 1], true).slice(0, 2), ...line(parts[i + 2], true).slice(0, 2)]);
    const pair = (two, n) => two.length === 2 && said[n] === two[0] && said[n + 1] === two[1]; from = at[0] ?? 0; to = at.length ? at.at(-1) + 1 : 0;
    const start = at.filter(n => pair(before.slice(-2), n)).at(-1); if (start !== undefined) from = start + 2; else while (from < to && before.includes(said[from])) from++;
    const end = at.find(n => n > from && pair(after.slice(0, 2), n)); if (end) to = end; else while (from < to && next.has(said[to - 1])) to--;
  }
  const mine = words.filter((_, n) => place[n] >= from && place[n] < to); return said.slice(from, to).some((_, n) => !small(from + n)) && mine.length <= 9 ? bare(mine.join(' ')) : '';
}
// Two misses side by side: your words there belong to both, so they can't be a wording for either one.
const shares = (r, parts, k, lang) => !r.spot?.[k] && parts.some(q => q.versions && q.k !== k && r.marked[q.k] !== 'heard' && !r.spot?.[q.k] && yourWords(r, parts, q.k, lang) === yourWords(r, parts, k, lang));
function feedback(r, parts, lang) {
  const i = r.lines[r.at], own = details(r.now.n, i), lost = r.missed[i] || [], easy = [], also = [], others = [], all = parts.filter(p => p.versions).map(p => ({ ...p, text: bare(p.text), mine: yourWords(r, parts, p.k, lang) }));
  const rows = all.map(p => {
    const { mine } = p, key = own[p.k]?.term, was = r.marked[p.k], state = lost.includes(p.k) ? 'lost' : was === 'unsure' ? 'unsure' : 'heard', same = core(mine, lang) === core(p.text, lang), swap = r.swaps?.[p.k];
    if (state === 'heard') { const { more, words } = otherWays(p, lang), ways = [...more, ...words.map(([w, all]) => `${w} → ${all.join(' / ')}`)].filter(w => core(w, lang) !== core(mine, lang)); if (ways.length) others.push(`<p>${quoted(p.text, lang)}: <span lang="${lang}">${esc(ways.join(', '))}</span>.</p>`); if (same || !mine || was !== 'heard' || shares(r, parts, p.k, lang)) { easy.push(p.text); return ''; } also.push(`${quoted(mine, lang)} for ${quoted(p.text, lang)}`); return ''; }
    const { more, words } = otherWays(p, lang);
    const said = swap ? `You said ${quoted(swap[0], lang)}, and the line has ${quoted(swap[1], lang)}.` : mine && !same ? `${shares(r, parts, p.k, lang) ? 'Around here you' : 'You'} said ${quoted(mine, lang)}.` : state === 'unsure' ? 'I’m not sure I heard this one.' : 'I didn’t hear this one.';
    return `<li class="${state === 'lost' ? 'gone' : 'doubt'}"><p>${said} The answer is ${quoted(p.text, lang)}.</p>
      ${more.length ? `<p>You could also say ${listOf(more, lang)}.</p>` : ''}${words.map(([w, all]) => `<p>For ${quoted(w, lang)}: ${listOf(all, lang)}.</p>`).join('')}${WORDS[key] ? `<details><summary>${esc(term(key).en)}, <span lang="es">${esc(term(key).es)}</span></summary>${wordHelp(key, lang, r.said)}</details>` : spokenList(spokenFor('', p.versions.join(' ')))}
      ${state === 'unsure' || mine && !same && !swap && !firm(p, lang) ? `<div class="pills">${button('means', state === 'unsure' ? 'I had it right' : 'Mine means the same', 'small', p.k)}${state === 'unsure' ? button('lostit', 'I lost it', 'small', p.k) : ''}</div>` : ''}</li>`;
  }).join('');
  const right = (also.length ? `<p>Also right: ${also.join('; ')}.</p>` : '') + (easy.length ? `<p>${easy.length === all.length ? 'Every detail came through' : 'You kept'}: ${listOf(easy, lang)}.</p>` : '') + (others.length ? `<details><summary>Other ways to say what you got</summary>${others.join('')}</details>` : '');
  return `<ul class="compare">${rows}${right && `<li class="kept">${right}</li>`}</ul>`;
}

// Wordings you've told the app mean the same as ours. They count from then on, and go into the copy so they can be checked.
const Mine = {
  list: Local.get('mine') || [],
  add(said, meant, lang) { this.list = [...this.list, { said, meant, lang }].slice(-300); Local.set('mine', this.list); },
  has: (p, said, lang) => Mine.list.some(m => m.lang === lang && p.versions.includes(m.meant) && find(said, m.said, lang).sure === 2),
};

const Answers = {
  list: Local.get('answers') || [],
  keep() { this.list = this.list.slice(-60); Local.set('answers', this.list); },
  add(a) { this.list.push({ at: Date.now(), version: VERSION, ...a }); this.keep(); }, last: () => Answers.list.at(-1),
  // The last times the phone gave no words, with how it listened, so the copy can show why.
  gone: Local.get('unheard') || [],
  unheard(why, lang) { const r = S.run; this.gone = [...this.gone, { at: Date.now(), version: VERSION, why, ear: Listen.tongue(lang), how: Listen.how, game: r.now?.mode || r.kind, n: r.now?.n, line: r.at + 1 }].slice(-10); Local.set('unheard', this.gone); },
  // Your own marks next to the app's, for the answer on screen.
  mine(lost) { const a = this.last(); if (a?.marks) { a.mine = lost; this.keep(); } },
  text(a) {
    const time = new Date(a.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), head = `${a.flag ? 'WRONG MARK' : 'Answer'}, ${time}, version ${a.version}, ${a.ear}, ${JSON.stringify(a.how || {})}`;
    if (a.card) return `${head}\nCard: ${a.card}\nI said: ${a.said}\nApp: ${a.match}`;
    const line = lineOf(a.n, a.i), parts = line ? answerParts(line.answer).filter(p => p.versions) : [], named = f => parts.filter(p => f(p.k)).map(p => p.text).join('; ') || 'none';
    return `${head}\nLine: ${a.n}, ${a.i}: ${line ? plain(line.text) : 'gone'}\nI said: ${a.said}${a.raw !== a.said ? `\nPhone wrote: ${a.raw}` : ''}\nApp marked lost: ${named(k => a.marks[k] === 'lost')}\nApp not sure: ${named(k => a.marks[k] === 'unsure')}${a.mine ? `\nMy marks, lost: ${named(k => a.mine.includes(k))}` : ''}`;
  },
  copy() { const wrong = this.list.filter(a => a.flag), rest = this.list.filter(a => !a.flag).slice(-10); return [...wrong, ...rest].map(this.text).join('\n\n') + (this.gone.length ? `\n\nTimes the phone gave no words:\n${this.gone.map(g => `${new Date(g.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}, version ${g.version}, ${g.game} ${g.n}, line ${g.line}, ${g.ear}, ${g.why}, ${JSON.stringify(g.how)}`).join('\n')}` : '') + (Mine.list.length ? `\n\nI said these mean the same:\n${Mine.list.map(m => `${m.said} = ${m.meant}`).join('\n')}` : '') + (Misheard.list.length ? `\n\nWords the phone got wrong:\n${Misheard.text()}` : ''); },
};
const flagButton = () => Answers.last() ? button('wrongmark', Answers.last().flag ? 'Saved as a wrong mark' : 'This mark is wrong', 'small' + (Answers.last().flag ? ' live' : '')) : '';
function reportList() {
  const wrong = Answers.list.filter(a => a.flag).length;
  return `<h3>Tell Claude what went wrong</h3><p>${wrong ? `You flagged ${plural(wrong, 'mark')}.` : 'Tap “This mark is wrong” after an answer to keep it here.'} The copy also holds your last ten answers and every fix below, as text. It stays on this phone until you paste it somewhere.</p>${Answers.list.length || Answers.gone.length || Misheard.list.length || Mine.list.length ? button('reportcopy', 'Copy it all for Claude', 'plain') : ''}`;
}
// Under a card you got right: what else would have been right.
function cardMore(c, lang) { const more = (WORDS[c.key]?.[HELP[lang].also] || []).map(([w]) => w).filter(w => w !== c[lang]).slice(0, 4); return `${more.length ? `<p>You could also say ${listOf(more, lang)}.</p>` : ''}<div class="pills">${flagButton()}</div>`; }
const redraw = () => { const y = scrollY; draw(); keep(); scrollTo(0, y); };
const feedbackActs = {
  means(k) { // counts now, and next time too
    const r = S.run, i = r.lines[r.at], { parts, lang } = target(r, r.now), said = yourWords(r, parts, +k, lang); if (said && r.marked[k] === 'lost' && !shares(r, parts, +k, lang)) Mine.add(said, parts.find(p => p.k === +k).versions[0], lang);
    r.missed[i] = (r.missed[i] || []).filter(x => x !== +k); r.unsure = r.unsure.filter(x => x !== +k); r.marked[k] = 'heard'; if (r.swaps) delete r.swaps[k]; Answers.mine(r.missed[i]); redraw();
  },
  lostit(k) { const r = S.run, i = r.lines[r.at]; r.missed[i] = [...new Set([...r.missed[i] || [], +k])]; r.unsure = r.unsure.filter(x => x !== +k); Answers.mine(r.missed[i]); redraw(); },
  wrongmark() { const a = Answers.last(); a.flag = !a.flag; Answers.keep(); redraw(); say(a.flag ? 'Saved with this line. Copy it from Progress when you like.' : 'Taken off.'); },
  reportcopy(_, el) { navigator.clipboard.writeText(Answers.copy()).then(() => el.textContent = 'Copied. Paste it to Claude.', () => el.textContent = 'Copying isn’t allowed here'); },
};
