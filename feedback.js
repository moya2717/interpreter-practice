// After a voice answer: your words beside the right ones, detail by detail. A synonym counts, and a miss shows the answer and other ways to say it.
// Every answer also stays on this phone for a while, so a wrong mark can be copied to Claude with the line it belongs to.

// Which of your words each piece of the marked text came from, so "2,300" can point back at "dos mil trescientos".
function wordPlaces(words, lang) { return words.map((_, n) => tokens(words.slice(0, n + 1).join(' '), lang).length - 1).map((place, n, all) => Math.min(place, ...all.slice(n + 1, n + 2))); } // the “y” of “cuarenta y dos” belongs to its number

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

// Other everyday ways to say a detail: the ones for the whole phrase, or the ones for a word in it. The less exact ones stand apart, each with what it loses.
function otherWays(p, lang, source = '') {
  const { lists } = groupsOf(lang), id = v => { const g = grouped(tokens(v, lang), lang).out; return g.length === 1 && g[0][0] === '#' ? +g[0].slice(1) : -1; }, plainer = w => tokens(w, lang).join(' '), own = new Set(p.versions.map(plainer));
  const whole = p.versions.map(id).filter(n => n >= 0).flatMap(n => lists[n]), all = [...p.versions, ...whole.filter(w => !own.has(plainer(w)))].filter((w, n, all) => all.findIndex(x => plainer(x) === plainer(w)) === n).map(w => [w, loses(p, source, w, lang)]), more = all.filter(([w, why]) => !why && plainer(w) !== plainer(p.text)).map(([w]) => w).slice(0, 4), less = all.filter(([, why]) => why).slice(0, 3); if (whole.length) return { more, less, words: [] };
  const words = tokens(p.text, lang), { out, from } = grouped(words, lang), raw = p.text.split(' '), place = wordPlaces(raw, lang);
  return { more, less, words: out.map((w, n) => w[0] === '#' && [raw.filter((_, i) => place[i] >= from[n] && place[i] < (from[n + 1] ?? words.length)).map(bare).join(' '), lists[+w.slice(1)]]).filter(Boolean).map(([w, all]) => [w, all.filter(x => plainer(x) !== plainer(w) && !loses(p, source, x, lang) && !p.versions.some(v => plainer(v).includes(plainer(x)))).slice(0, 3)]).filter(([w, all]) => w && all.length).slice(0, 2) };
}
const core = (text, lang) => content(text, lang).join(' '), quoted = (w, lang) => `<b lang="${lang}">${esc(w)}</b>`, listOf = (all, lang) => all.map(w => quoted(w, lang)).join(', ');
const LESS = '<h4>Right, but less exact</h4>', fold = (title, ways) => ways && `<details><summary>${title}</summary>${ways}${ways.includes(LESS) ? '<p class="fine">This order is my own reading. No certified interpreter has checked it, and the exam takes any right wording.</p>' : ''}</details>`;
function waysToSay(p, lang, source) {
  const { more, less, words } = otherWays(p, lang, source), best = loses(p, source, p.text, lang) && closest(p, source, lang);
  return (best ? `<p>The closest is ${quoted(best, lang)}.</p>` : '') + (more.length ? `<p>You can also say ${listOf(more, lang)}.</p>` : '') + words.map(([w, all]) => `<p>For ${quoted(w, lang)}: ${listOf(all, lang)}.</p>`).join('') + (less.length ? `${LESS}<ul>${less.map(([w, why]) => `<li>${quoted(w, lang)}: ${esc(why)}.</li>`).join('')}</ul>` : '');
}

const LEADS = { en: /^(the|an?|my|your|his|her|our|their)$/, es: /^(el|la|los|las|una?|unos|unas|mis?|sus?|tus?|al|del)$/ };
// Your words over the right ones, with only what differs marked in each: crossed out when it's a miss, just tinted while it's a question.
const GAP = () => '<i class="gap" role="img" aria-label="something missing"></i>', plainRun = t => t, tint = t => `<mark>${t}</mark>`, crossed = t => `<s>${t}</s>`, green = t => `<b>${t}</b>`;
const MISS = [{ '': plainRun, off: crossed, close: crossed, gap: GAP }, { '': plainRun, off: green, close: green }], ASK = [{ '': plainRun, off: tint, close: t => `<u>${t}</u>`, gap: GAP }, { '': plainRun, off: tint, close: t => `<u>${t}</u>` }];
const side = (label, runs, lang, mark) => `<p class="side"><span>${label}</span> <span lang="${lang}">${runs.map(([t, state]) => mark[state](esc(t))).join(' ')}</span></p>`;
// When all that differs is a word a phone could take for the right one, it says so.
const maybePhone = ({ said, right }, lang) => { const [mine, ours] = [said, right].map(runs => runs.find(([, state]) => state === 'close')?.[0]); return mine && ours && !right.some(([, state]) => state === 'off') ? `${quoted(mine, lang)} is close to ${quoted(ours, lang)}, so your phone may have changed it.` : ''; };

// One look for every answer in every game: how it went, the sentence with the misses marked, then what to say instead. The rest opens with a tap.
const SIGN = { heard: ['✓', 'right'], lost: ['✕', 'missed'], unsure: ['?', 'not sure'] }, sign = state => `<i class="sign ${state}" role="img" aria-label="${SIGN[state][1]}">${SIGN[state][0]}</i>`;
const stateOf = (r, k) => (r.missed[r.lines[r.at]] || []).includes(k) ? 'lost' : r.said && r.marked?.[k] === 'unsure' ? 'unsure' : 'heard';
function verdict(r, parts) {
  const states = parts.filter(p => p.versions).map(p => stateOf(r, p.k)), count = s => states.filter(x => x === s).length, right = count('heard'), of = states.length;
  if (!r.said && right === of) return '<h1>What did you miss?</h1><p>Tap it in the sentence, or go on if you got it all. Other right words count too.</p>';
  return `<h1>${right === of ? of > 1 ? `All ${of} right` : 'Right' : `${right} of ${of} right`}${count('unsure') ? `, ${count('unsure')} to check` : ''}</h1><p class="signs">${states.map(sign).join('')}</p>`;
}
// A Spanish term the dictionaries and courts don't settle: what they say about it, whether you got it or not.
const nuance = key => WORDS[key]?.d ? tip('Worth knowing', WORDS[key].d) : '';
const alsoKnow = (own, lang, seen) => lang === 'en' ? '' : [...new Set(own.filter((_, k) => !seen(k)).map(d => nuance(d.term)))].filter(Boolean).map(note => `<li class="know">${note}</li>`).join('');
// A detail that needs a look: your words there, why, and what to say instead. "x" is the two of them side by side, from exact.
function detailRow({ p, x = { right: [[p.text, 'off']] }, state = 'lost', from, whose = 'You', why, ask, key, lang }) {
  const help = WORDS[key] ? wordHelp(key, lang) : spokenList(spokenFor('', p.versions.join(' '))), shown = x.right.map(([t]) => t).join(' '), ways = waysToSay({ ...p, text: shown }, lang, from) + help, miss = state === 'lost', [mine, right] = miss ? MISS : ASK;
  return `<li class="${miss ? 'gone' : 'doubt'}">${sign(state)}<p class="count">${esc(from || '')}</p>${x.mine ? side(miss ? `${whose} said` : 'I heard', x.said, lang, mine) : ''}${side(miss ? 'Say' : 'Answer', x.right, lang, right)}${why ? `<p>${why}</p>` : ''}${lang === 'es' ? nuance(key) : ''}${ask ? `<div class="pills">${ask}</div>` : ''}${fold('Other ways to say it', ways)}</li>`;
}
// You had it right. When your wording has a closer one, it says which and why, and still counts.
function rightRow(p, x, source, lang) {
  if (!x.mine || core(x.mine, lang) === core(p.text, lang) || x.right.some(([, state]) => state === 'off')) return ''; const why = loses(p, source, x.mine, lang);
  return why ? `<p>${quoted(x.mine, lang)} is right. ${quoted(bare(closest(p, source, lang)), lang)} is closer: ${esc(why)}.</p>` : `<p>${quoted(x.mine, lang)} also works for ${quoted(p.text, lang)}.</p>`;
}
function feedback(r, parts, lang) {
  const i = r.lines[r.at], own = details(r.now.n, i), all = parts.filter(p => p.versions).map(p => ({ ...p, text: bare(p.text) })), found = exact(r.said, parts, lang), maybe = likely(r.said, parts, lang, r.marked || {}, own.map(d => d.term)), also = [], others = []; let beside = '';
  const rows = all.map(p => {
    const state = stateOf(r, p.k), x = found[p.k], from = own[p.k]?.text, key = own[p.k]?.term, swap = r.swaps?.[p.k], wrong = WORDS[key] && mixUp(key, x.mine, lang), yours = r.marked[p.k] === 'heard', heardAs = !swap && maybe.find(m => m.k === p.k);
    if (state === 'heard' && r.close?.[p.k]) return detailRow({ p, x, state, lang, key, from, why: countedFor(r.close[p.k], lang), ask: button('lostit', 'I missed it', 'small', p.k) });
    if (state === 'heard') { if (yours && !x.shared) also.push(rightRow(p, x, from, lang)); const ways = waysToSay(p, lang, from); if (ways) others.push(`<p>${quoted(p.text, lang)}</p>${ways}`); return ''; }
    const why = swap && !x.right.some(([, s]) => s === 'off') ? `You said ${quoted(swap[0], lang)}, and the line has ${quoted(swap[1], lang)}.` : wrong ? `${quoted(wrong[0].split(',')[0], lang)}: ${esc(wrong[1])}.` : yours ? 'You marked this one.' : heardAs ? didYouSay(heardAs, lang) : !x.mine ? 'I didn’t hear this one.' : x.shared ? x.mine === beside ? '' : `Around here you said ${quoted(beside = x.mine, lang)}.` : state === 'unsure' ? maybePhone(x, lang) || 'I’m not sure it’s right.' : '';
    const ask = (heardAs ? button('likely', 'Yes, I said that', 'small', p.k) : '') + (state === 'unsure' ? button('means', 'I had it right', 'small', p.k) + button('lostit', 'I missed it', 'small', p.k) : x.mine && !yours && !x.shared && !swap && !wrong && !firm(p, lang) ? button('means', 'Mine means the same', 'small', p.k) : '');
    return detailRow({ p, x: x.shared || yours ? undefined : x, state, lang, key, why, ask, from });
  }).join('');
  const wrong = (r.wrong?.[i] || []).map((f, at) => wrongRow(f, lang, 'lost', button('factok', 'I said it right', 'small', at))).join('');
  const right = also.join('') + fold(`Other ways to say ${rows ? 'the rest' : 'it'}`, others.join(''));
  return `<ul class="compare">${rows}${wrong}${right && `<li class="kept">${sign('heard')}${right}</li>`}${alsoKnow(own, lang, k => stateOf(r, k) !== 'heard')}</ul>`;
}
// The end of a game: how much came through, and the one thing to work on.
const worstOf = x => lostByKind([x]).filter(k => k.lost).sort((a, b) => b.lost - a.lost || b.share - a.share)[0];
const outcome = s => `<p class="outcome"><b class="fig">${s.of - s.lost}</b> of ${s.of} details right</p>${bar([[s.of - s.lost, 'a']], s.of)}`;
const workOn = worst => worst ? `<div class="note"><p><b>Work on ${lower(KINDS[worst.kind].name)}.</b> You missed ${worst.lost} of ${worst.of}. ${KINDS[worst.kind].tip}</p></div>` : '';

// Your words as the phone wrote them, and everything for a mark that's off. Closed until you need it.
function setRight(r, lang) {
  return `<details class="fixes" ${r.fixing != null || r.addedHere || Answers.last()?.flag ? 'open' : ''}><summary>Did I get something wrong?</summary><p>I heard this. Tap a word I got wrong.</p><p class="heard" lang="${lang}">${saidWords(r)}</p><p>To change a mark, tap that detail in the sentence.</p><div class="pills">${addedButton(r)}${flagButton()}</div></details>`;
}
const addedButton = r => button('added', r.addedHere ? 'You marked: I added something' : 'I added something', 'small' + (r.addedHere ? ' live' : ''));
// The same signs on a card.
const cardVerdict = match => `<h2 class="signs">${sign(match === 'maybe' ? 'unsure' : match ? 'heard' : 'lost')}${match === true ? 'Right' : match === 'maybe' ? 'Close, but I’m not sure' : match ? `“${esc(match)}” is right too` : 'Not a match'}</h2>`;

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
  unheard(why, ear, r = S.run) { this.gone = [...this.gone, { at: Date.now(), version: VERSION, why, ear, how: Listen.how, game: r.now?.mode || r.kind, n: r.now?.n || '', line: r.at + 1 }].slice(-10); Local.set('unheard', this.gone); },
  // Your own marks next to the app's, for the answer on screen.
  mine(lost) { const a = this.last(); if (a?.marks) { a.mine = lost; this.keep(); } },
  text(a) {
    const time = new Date(a.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), head = `${a.flag ? 'WRONG MARK' : 'Answer'}, ${time}, version ${a.version}, ${a.ear}, ${JSON.stringify(a.how || {})}`;
    if (a.card) return `${head}\nCard: ${a.card}\nI said: ${a.said}\nApp: ${a.match}`;
    const line = lineOf(a.n, a.i), parts = line ? answerParts(line.answer).filter(p => p.versions) : [], named = f => parts.filter(p => f(p.k)).map(p => p.text).join('; ') || 'none';
    return `${head}\nLine: ${a.n}, ${a.i}: ${line ? plain(line.text) : 'gone'}\nI said: ${a.said}${a.raw !== a.said ? `\nPhone wrote: ${a.raw}` : ''}\nApp marked lost: ${named(k => a.marks[k] === 'lost')}\nApp not sure: ${named(k => a.marks[k] === 'unsure')}${a.mine ? `\nMy marks, lost: ${named(k => a.mine.includes(k))}` : ''}`;
  },
  copy() { const wrong = this.list.filter(a => a.flag), rest = this.list.filter(a => !a.flag).slice(-10); return [...wrong, ...rest].map(this.text).join('\n\n') + (this.gone.length ? `\n\nTimes the phone gave no words:\n${this.gone.map(g => `${new Date(g.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}, version ${g.version}, ${g.game} ${g.n}, line ${g.line}, ${g.ear}, ${g.why}, ${JSON.stringify(g.how)}`).join('\n')}\n${navigator.userAgent}` : '') + (Mine.list.length ? `\n\nI said these mean the same:\n${Mine.list.map(m => `${m.said} = ${m.meant}`).join('\n')}` : '') + (Misheard.list.length ? `\n\nWords the phone got wrong:\n${Misheard.text()}` : ''); },
};
const flagButton = () => Answers.last() ? button('wrongmark', Answers.last().flag ? 'Saved as a wrong mark' : 'This mark is wrong', 'small' + (Answers.last().flag ? ' live' : '')) : '';
function reportList() {
  const wrong = Answers.list.filter(a => a.flag).length;
  return `<h3>Tell Claude what went wrong</h3><p>${wrong ? `You flagged ${plural(wrong, 'mark')}.` : 'Tap “This mark is wrong” after an answer to keep it here.'} The copy also holds your last ten answers and every fix below, as text. It stays on this phone until you paste it somewhere.</p>${Answers.list.length || Answers.gone.length || Misheard.list.length || Mine.list.length ? button('reportcopy', 'Copy it all for Claude', 'plain') : ''}`;
}
// Under a card you got right: what else would have been right.
function cardMore(c, lang) { const more = (WORDS[c.key]?.[HELP[lang].also] || []).map(([w]) => w).filter(w => w !== c[lang] && w !== S.run.match).slice(0, 4); return `${more.length ? `<p>You could also say ${listOf(more, lang)}.</p>` : ''}<div class="pills">${flagButton()}</div>`; }
const redraw = () => { rethink(S.run); const y = scrollY; draw(); keep(); scrollTo(0, y); };
const feedbackActs = {
  means(k) { // counts now, and next time too
    const r = S.run, i = r.lines[r.at], { parts, lang } = target(r, r.now), { mine, shared } = exact(r.said, parts, lang)[k]; if (mine && r.marked[k] === 'lost' && !shared) Mine.add(mine, parts.find(p => p.k === +k).versions[0], lang);
    r.missed[i] = (r.missed[i] || []).filter(x => x !== +k); r.unsure = r.unsure.filter(x => x !== +k); r.marked[k] = 'heard'; if (r.swaps) delete r.swaps[k]; Answers.mine(r.missed[i]); redraw();
  },
  likely(k) { // your word for it that the phone got it wrong, so your answer is put right and marked again
    const r = S.run, { parts, lang } = target(r, r.now), { from, to, meant } = likely(r.said, parts, lang, r.marked, details(r.now.n, r.lines[r.at]).map(d => d.term)).find(m => m.k === +k), words = r.said.split(' '), end = words[to - 1].match(/[.,;:?!”"]*$/)[0];
    r.said = [...words.slice(0, from), meant + end, ...words.slice(to)].join(' '); r.guesses = [r.said]; const y = scrollY; markAnswer(); scrollTo(0, y);
  },
  factok(at) { const r = S.run; r.wrong[r.lines[r.at]].splice(at, 1); redraw(); },
  lostit(k) { const r = S.run, i = r.lines[r.at]; r.missed[i] = [...new Set([...r.missed[i] || [], +k])]; r.unsure = r.unsure.filter(x => x !== +k); if (r.close?.[k]) r.marked[k] = 'lost'; Answers.mine(r.missed[i]); redraw(); },
  wrongmark() { const a = Answers.last(); a.flag = !a.flag; Answers.keep(); redraw(); say(a.flag ? 'Saved with this line. Copy it from Progress when you like.' : 'Taken off.'); },
  reportcopy(_, el) { navigator.clipboard.writeText(Answers.copy()).then(() => el.textContent = 'Copied. Paste it to Claude.', () => el.textContent = 'Copying isn’t allowed here'); },
};
