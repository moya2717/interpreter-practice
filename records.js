// Every game's record on the Progress page: one figure to see at a glance, and the rest when you tap it.
const FEW = 3; // with fewer rounds than this, a rate is a first impression and the page says so
const inRounds = (list, one, many) => `in ${plural(list.length, one, many)}${list.length < FEW ? ', too early to tell' : ''}`;
const total = scores => scores.reduce((sum, s) => ({ kept: sum.kept + s.of - s.lost, of: sum.of + s.of }), { kept: 0, of: 0 }), keptIn = plays => total(plays.map(scoreRun));
const share = ({ kept, of }) => of ? `${Math.round(kept / of * 100)}%` : '–';
const middle = list => { const s = [...list].sort((a, b) => a - b), n = s.length; return n ? (s[Math.floor((n - 1) / 2)] + s[Math.ceil((n - 1) / 2)]) / 2 : null; };

const line = (name, n, of, more = '', cls = 'a') => of ? `<li><b>${name}</b>${more && `<span>${more}</span>`}${bar([[n, cls]], of)}<i>${n} of ${of}</i></li>` : '';
const tally = rows => rows.join('') && `<ul class="rows wide">${rows.join('')}</ul>`;
const latest = (plays, row) => `<h4>Latest</h4><ul class="rows">${plays.slice(-5).map(row).join('')}</ul>`;
const latestKept = (plays, note) => latest(plays, x => { const s = scoreRun(x); return line(short(x.day), s.of - s.lost, s.of, note(x)); });

// How talks end, from the endings the game has. Half the trust or more is peace.
const ENDINGS = ['Treaty signed', 'Shook hands', 'The peace holds', 'Nobody signed', 'Talks broke off'];
const endingOf = p => SHOWS.contact.ends.findIndex(([at]) => p.level / SHOWS.contact.full >= at);
const outcomes = talks => ({ peace: talks.filter(p => endingOf(p) < 3).length, none: talks.filter(p => endingOf(p) === 3).length, off: talks.filter(p => endingOf(p) === 4).length });
// How well each alien gets through. It needs eight details from one before it says anything.
function aliensHeard(plays) {
  const by = {};
  for (const p of plays) for (const [i, lost] of Object.entries(p.lines)) { const said = lineOf(p.n, i), name = said && raceAt(scriptOf(p.n), said.who, i), a = name && (by[name] ||= { name, of: 0, lost: 0 }); if (a) { a.of += details(p.n, i).length; a.lost += lost.length; } }
  return Object.values(by).filter(a => a.of >= 8).sort((a, b) => b.lost / b.of - a.lost / a.of);
}
function contactMore(plays) {
  const talks = plays.filter(p => !p.trial), trials = plays.filter(p => p.trial), heard = aliensHeard(plays);
  return `${talks.length ? `<h4>How the talks ended</h4>${tally(ENDINGS.map((name, i) => line(name, talks.filter(p => endingOf(p) === i).length, talks.length, '', i < 3 ? 'a' : i === 3 ? 'b' : 'c')))}<p>The first three are peace. Talks that break off are the closest this game comes to war.</p>` : ''}
  ${talks.length ? `<h4>Peace with each race</h4>${tally(Object.keys(ALIENS).map(name => { const own = talks.filter(p => hasRace(scriptOf(p.n), name)); return line(`The ${name}`, outcomes(own).peace, own.length, outcomes(own).off ? `${outcomes(own).off} broke off` : ''); }))}` : ''}
  ${trials.length ? `<h4>Butterfly trials</h4>${tally([line('Right verdicts', trials.filter(p => p.turned == null).length, trials.length)])}` : ''}
  ${heard.length ? `<h4>Details kept, hardest alien first</h4>${tally(heard.map(a => line(`The ${a.name}, ${lower(KINDS[ALIENS[a.name].kind].name)}`, a.of - a.lost, a.of)))}` : ''}`;
}
function witnessMore(plays) {
  const calls = callsIn(plays), errors = calls.filter(c => c.real), bluffs = calls.filter(c => !c.real), right = list => list.filter(c => c.right).length;
  return `${calls.length ? `<h4>Objections</h4>${tally([line('Real errors you corrected', right(errors), errors.length), line('Bluffs you stood up to', right(bluffs), bluffs.length)])}` : ''}${latestKept(plays, p => `Jury ${p.level}`)}`;
}
function stealMore(plays) {
  const fights = fightsIn(plays), matches = matchesIn(plays), points = pointsIn(plays), his = plays.flatMap(p => callsOf(p, true)), good = rightIn(plays), faced = LADDER.filter(f => fightsWith(fights, f).length), into = who => points.filter(p => lineOf(p.n, p.i)?.who === who), kindOf = p => details(p.n, p.i)[p.k]?.kind, row = (name, list) => line(name, wins(list), list.length);
  const ended = won => ['knockout', 'submission', 'decision'].map(how => [how, fights.filter(p => p.end.won === won && p.end.how === how).length]).filter(([, n]) => n).map(([how, n]) => `${n} by ${how}`).join(', ');
  return `${fights.length ? `<h4>You against each opponent</h4>${tally(faced.map(f => { const mine = fightsWith(fights, f), [won] = tallyOf(mine); return line(nameOf(f), won, mine.length, 'Won'); }))}<h4>How your fights ended</h4><p>${ended(true) ? `You won ${ended(true)}.` : 'No wins yet.'}${ended(false) ? ` You lost ${ended(false)}.` : ''}</p>${latest(fights, p => `<li><b>${short(p.day)}</b><span>${p.end.won ? 'Beat' : 'Lost to'} ${nameOf(foeOf(p))}, by ${p.end.how}, round ${p.rounds.length}</span></li>`)}` : ''}
  ${his.length ? `<h4>When they correct you</h4>${tally([row('Bluffs you stood up to', his.filter(c => !c.real)), row('Real corrections you called right', his.filter(c => c.real))])}` : ''}
  <h4>Errors caught</h4>${tally([row('Into Spanish', into('Q')), row('Into English', into('A')), ...good.length ? [row('Right versions you left alone', good)] : []])}<h4>By kind of error</h4>${tally(Object.keys(KINDS).map(k => row(KINDS[k].name, points.filter(p => kindOf(p) === k))))}
  ${matches.length ? `<p>These include ${plural(matches.length, 'match', 'matches')} from before the fights. You won ${matches.filter(p => p.points.filter(x => x.caught).length > p.points.length / 2).length}.</p>` : ''}`;
}
function rallyMore(plays) {
  const into = who => plays.filter(p => scriptOf(p.n)?.who === who), whole = p => p.row >= details(p.n, scriptOf(p.n).lines.length - 1).length, best = longest(plays);
  return `${tally([...[['Spanish', 'Q'], ['English', 'A']].map(([name, who]) => into(who).length ? line(`Longest into ${name}`, longest(into(who)), best) : ''), line('Kept to the very end', plays.filter(p => scriptOf(p.n) && whole(p)).length, plays.length)])}
  <h4>Longest against each player</h4>${tally(PLAYERS.map(p => against(plays, p).length ? line(p.name, longest(against(plays, p)), best) : ''))}
  ${latest(plays, p => `<li><b>${short(p.day)}</b><span>${playerOf(p.n)?.name.split(' ').at(-1) || ''}</span>${bar([[p.row, 'a']], best || 1)}<i>${plural(p.row, 'detail')}</i></li>`)}`;
}
function simMore(all) {
  const past = simRounds(all), timed = past.flatMap(s => s.lag).filter(l => l.s != null), state = k => timed.filter(l => l.state === k).length;
  return `${timed.length ? `<h4>Your décalage, by phrase</h4>${tally([line('In range, 2 to 6 seconds', state('in'), timed.length), line('Too close', state('close'), timed.length, '', 'b'), line('Falling behind', state('behind'), timed.length, '', 'c')])}` : ''}
  <h4>Details kept, by speed</h4>${tally(PACES.map(pace => { const t = total(past.filter(s => s.pace === pace)); return line(`${pace} words a minute`, t.kept, t.of); }))}`;
}

// The games in the order of the Games tab. Each says which rounds are its own, its figure, what the figure means, and what's behind it.
const RECORDS = [
  { game: 'rally', art: () => NET, plays: rallyRuns, figure: longest, means: p => `Details in your longest sentence, from ${plural(p.length, 'rally', 'rallies')}`, more: rallyMore },
  { game: 'witness', art: () => face(cast('Doña Chela')), plays: all => scenePlays(all, 'witness'), figure: p => `${Math.max(...p.map(x => x.level))} of 12`, means: p => `Your fullest jury, in ${plural(p.length, 'witness', 'witnesses')}`, more: witnessMore },
  { game: 'steal', art: () => face(cast(nextFoe(fightsIn(stealRuns(docs()))).face)), plays: stealRuns, more: stealMore,
    figure: p => fightsIn(p).length ? tallyOf(fightsIn(p)).join('-') : `${wins(pointsIn(p))} of ${pointsIn(p).length}`,
    means: p => fightsIn(p).length ? `Fights won and lost, with ${LADDER.filter(f => beaten(fightsIn(p), f)).length} of ${LADDER.length} opponents beaten. ${wins(pointsIn(p))} of ${pointsIn(p).length} errors caught` : `Errors caught ${inRounds(p, 'match', 'matches')}` },
  { game: 'docket', art: () => GAVEL, plays: docketRuns, figure: p => `${p.flatMap(x => x.kept).length} of ${p.flatMap(x => [...x.kept, ...x.dropped]).length}`, means: p => `Court terms kept ${inRounds(p, 'list')}`, more: p => latest(p, x => line(short(x.day), x.kept.length, x.kept.length + x.dropped.length, 'Terms')) },
  { game: 'notes', art: () => PAD, plays: notesRuns, figure: p => share(keptIn(p)), means: p => `Details kept from your notes ${inRounds(p, 'sheet')}`, more: p => latestKept(p, x => HOW_HARD[scriptOf(x.n).level]) },
  { game: 'shadow', art: () => ECHO, plays: shadowRuns, figure: p => `${p.filter(x => x.felt === 'whole').length} of ${p.length}`, means: p => `Rounds where you kept up the whole way, by your own word${p.length < FEW ? ', too early to tell' : ''}`,
    more: p => latest(p, x => `<li><b>${short(x.day)}</b><span>${TONGUES[x.lang]}, ${x.pace} words a minute</span><i>${x.of ? `Wrote ${x.wrote} of ${x.of}` : JOBS[x.job].name}</i></li>`) },
  { game: 'contact', art: () => face(ALIENS.Veshi.draw()), plays: all => scenePlays(all, 'contact'), more: contactMore,
    figure(p) { const talks = p.filter(x => !x.trial), { peace } = outcomes(talks); return talks.length ? `${peace} of ${talks.length}` : `${p.filter(x => x.turned == null).length} of ${p.length}`; },
    means(p) { const talks = p.filter(x => !x.trial), { none, off } = outcomes(talks); return talks.length ? `Talks that ended in peace${talks.length < FEW ? ', too early to tell' : ''}. ${none} with no deal, ${off} broke off` : `Right verdicts ${inRounds(p, 'Butterfly trial')}`; } },
  { game: 'sim', art: () => PODIUM, plays: simRounds, more: (_, all) => simMore(all),
    figure(p) { const s = middle(p.flatMap(r => r.lag).map(l => l.s).filter(x => x != null)); return s == null ? share(total(p)) : `${Math.round(s * 10) / 10} s`; },
    means: p => `${p.some(r => r.timed) ? 'Your usual décalage' : 'Details kept'} ${inRounds(p, 'round')}${p.some(r => r.early) ? `, ${p.filter(r => r.early).length} of them ended early` : ''}${p.some(r => r.timed) ? `. You kept ${share(total(p))} of the details` : ''}` },
  { game: 'sight', art: () => PAPER, plays: sightRuns, figure: p => share(keptIn(p)), means: p => `Details kept ${inRounds(p, 'document')}. ${p.length > 1 ? 'Usually' : 'You took'} ${clock(middle(p.map(x => x.used)))} of the six minutes`, more: p => latestKept(p, x => clock(x.used)) },
  { game: 'lawyer', art: () => runner(), plays: lawyerRounds, figure: p => Math.max(...p.map(r => r.row)), means: p => `Your most terms in a row. ${plural(p.length, 'round')} so far, up to level ${Math.max(...p.map(r => r.level))}`, more(p) { const best = Math.max(1, ...p.map(r => r.row)); return latest(p, r => `<li><b>${short(r.day)}</b><span>Level ${r.level}</span>${bar([[r.row, 'a']], best)}<i>${r.row} in a row</i></li>`); } },
  { game: 'book', art: () => PAPER, plays: all => scenePlays(all, 'book'), figure: p => share(keptIn(p)), means: p => `Details kept ${inRounds(p, 'case')}`, more: p => latestKept(p, x => `Jury ${x.level}`) },
];

function recordsView(all) {
  const left = byTime(all).flatMap(d => (d.early || []).map(x => ({ ...x, day: d.day }))), played = RECORDS.map(r => ({ ...r, list: r.plays(all), early: left.filter(x => gameOf(x) === r.game) })), done = played.filter(r => r.list.length || r.early.length), rest = played.filter(r => !done.includes(r) && r.game !== 'book').map(r => GAMES[r.game]);
  return `<h2>Your games</h2>${done.length ? `<p>Counted from the rounds you finished, with the unfinished ones apart. Tap one to see more.</p>
  <div class="records">${done.map(r => `<details><summary>${r.art()}<b>${GAMES[r.game]}</b><strong>${r.list.length ? r.figure(r.list) : '–'}</strong><span>${r.list.length ? `${r.means(r.list)}.` : ''}${r.early.length ? ` ${r.early.length} left unfinished.` : ''}</span></summary>${r.list.length ? r.more(r.list, all) : ''}${r.early.length ? `<h4>Left unfinished</h4><ul class="rows">${r.early.slice(-5).map(earlyRow).join('')}</ul><p>They count only the lines you got to.</p>` : ''}</details>`).join('')}</div>` : ''}
  ${rest.length ? `<p>${done.length ? 'Not played yet' : 'Play any of these and its record shows up here'}: ${rest.join(', ')}.</p>` : ''}`;
}
