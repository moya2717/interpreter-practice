// The Games tab: what to work on next, then one card per game with what's waiting for you in it.
const gameCard = (act, name, skill, line, art) => `<button class="game" data-do="${act}"><small>${skill}</small><b>${name}</b><span>${line}</span>${art}</button>`;

// The next game is the one for what you lose most, or the exam part you've practised least here in the last week.
function nextUp(all) {
  const game = matchedGame(all, today()); if (game && !playedToday(all, game.act)) return { act: game.act, face: ALIENS.Mur, head: `${game.head}: ${lower(GAMES[game.act])}`, body: game.line };
  const weak = weakKind(all), recent = runs(all).filter(r => local(r.day) > Date.now() - 7 * 864e5), part = r => r.mode === 'sight' || r.skill === 'sight' ? 'sight' : r.t === 'lawyer' || r.mode === 'sim' || r.skill === 'sim' ? 'sim' : 'cons', done = k => recent.filter(r => part(r) === k).length;
  if (weak) { const [who] = Object.entries(ALIENS).find(([, a]) => a.kind === weak.kind) || []; if (who) return { act: 'race', arg: who, face: ALIENS[who], head: `Work on ${lower(KINDS[weak.kind].name)}`, body: `You lost ${weak.lost} of ${weak.of} lately. The ${who} will test exactly that.` }; }
  if (!recent.length) return { act: 'contact', face: ALIENS.Orrun, head: 'Start with consecutive', body: 'Two sides, two languages, and only you in between.' };
  const least = ['cons', 'sim', 'sight'].sort((a, b) => done(a) - done(b))[0];
  return { act: { cons: 'contact', sim: 'sim', sight: 'sight' }[least], face: ALIENS.Mur, head: `Try some ${lower(PARTS[least])}`, body: 'It’s the part of the exam you’ve practised least here this week.' };
}

function gamesView() {
  if (S.pick) return PICKS[S.pick]();
  const all = docs(), next = nextUp(all), best = bestRound(all).row, back = owed(all, midnight()).length, rounds = simRounds(all), stands = scenePlays(all, 'witness'), last = rounds.at(-1), talks = scenePlays(all, 'contact'), rallies = rallyRuns(all), fights = fightsIn(stealRuns(all)), lists = docketRuns(all), papers = sightRuns(all), shadows = shadowRuns(all), sheets = notesRuns(all), trials = talks.filter(p => p.trial).length, right = talks.filter(p => p.trial && p.turned == null).length, signed = talks.filter(p => p.level === SHOWS.contact.full).length;
  return `<header class="pad"><p class="date">Next for you</p><h1>${next.head}</h1><p>${next.body}</p>${button(next.act, 'Play now', 'main', next.arg)}</header>
  <section>
    <h2>Warm up</h2>
    ${gameCard('shadow', 'Shadowing', 'Your décalage, one language at a time', shadows.length ? `${plural(shadows.length, 'round')} so far. Last time: ${lower(JOBS[shadows.at(-1).job].name)}, at ${shadows.at(-1).pace}.` : 'Repeat the speaker word for word, right behind. Later, write down every number too.', ECHO)}
    ${gameCard('notes', 'Note-taking gym', 'Consecutive, from your own notes', sheets.length ? `${plural(sheets.length, 'sheet')} so far. ${(s => `Last time you kept ${s.of - s.lost} of ${s.of}.`)(scoreRun(sheets.at(-1)))}` : 'Names, dates and amounts come fast. Jot them down, then interpret.', PAD)}
    <h2>Games</h2>
    ${gameCard('rally', 'The rally', 'Four players, for your memory', rallies.length ? `Your longest is ${plural(longest(rallies), 'detail')} in one breath, in ${plural(rallies.length, 'rally', 'rallies')}.` : 'One sentence. It grows by one detail every time you keep it all.', NET)}
    ${gameCard('witness', 'Mock witness', 'Consecutive, on the stand', stands.length ? `${plural(stands.length, 'witness', 'witnesses')} so far. Your fullest jury: ${Math.max(...stands.map(p => p.level))} of 12.${callsIn(stands).length ? ` ${callsText(callsIn(stands)).split('.')[0]}.` : ' Lawyers now object to what’s on the record, and some are bluffing.'}` : 'They ramble and change their story, and a lawyer objects to your words. The jury hears only you.', face(cast('Doña Chela')))}
    ${gameCard('steal', 'Steal the point', 'Five opponents and a boss', beaten(fights, BOSS) ? 'You’ve beaten the whole ladder.' : fights.some(p => p.foe) ? `Next up: ${nameOf(nextFoe(fights))}. ${nextFoe(fights).habit}` : 'They interpret, and you catch the mistake. Then they correct you.', face(cast(nextFoe(fights).face)))}
    ${gameCard('docket', 'The docket', 'Consecutive, fresh every time', lists.length ? `${plural(lists.length, 'list')} so far.${back ? ` ${plural(back, 'missed term')} waiting for you.` : ''}` : 'Short matters, never the same list twice, built around terms you’ve missed.', GAVEL)}
    ${gameCard('contact', 'First contact', 'Eight races, from kind to touchy', talks.length ? `${plural(talks.length, 'dispute')} so far, ${signed ? `${plural(signed, 'treaty', 'treaties')} signed` : 'no treaty yet'}. ${trials ? `${plural(right, 'right verdict')} in ${plural(trials, 'Butterfly trial')}.` : signed ? 'Ready for a Butterfly trial?' : ''}${(next => next ? ` Next in the story: ${esc(next.title)}.` : '')(nextCase(memory(all)))}` : 'Aliens with treaties, hearings and grudges need an interpreter.', face((next.face || ALIENS.Ollo).draw()))}
    ${gameCard('sim', 'Simultaneous', 'Pick the case and the speed', last ? `Last time you kept ${last.of - last.lost} of ${last.of} at ${last.pace} words a minute${last.timed ? `, in range ${last.count('in')} of ${last.timed}` : ''}.` : 'Court speeches to interpret over, with your décalage timed.', PODIUM)}
    ${gameCard('sight', 'Sight translation', 'Read it aloud, both ways', papers.length ? `${plural(papers.length, 'document')} so far, ${newPapers(papers) || 'none'} still new. ${(s => `Last time you kept ${s.of - s.lost} of ${s.of}.`)(scoreRun(papers.at(-1)))}` : 'Two minutes to read, four to interpret, and a partner when you’re stuck.', PAPER)}
    ${gameCard('lawyer', 'Runaway lawyer', 'Simultaneous, into Spanish', `${best ? `Your best is ${best} in a row.` : 'Can you keep up as it gets faster?'}${back ? ` ${plural(back, 'missed term')} to win back.` : ''}`, runner())}
    ${casesView()}
    <p class="fine">Court terms you miss here come back in your daily cards, and hidden in later games. The scores come from your own marks.</p>
  </section>`;
}
