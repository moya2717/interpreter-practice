// The Games tab: what to work on next, then one card per game with what's waiting for you in it.
const gameCard = (act, name, skill, line, art) => `<button class="game" data-do="${act}"><small>${skill}</small><b>${name}</b><span>${line}</span>${art}</button>`;

// The next game is the one for what you lose most, or the exam part you've practised least here in the last week.
function nextUp(all) {
  const weak = weakKind(all), recent = runs(all).filter(r => local(r.day) > Date.now() - 7 * 864e5), sim = recent.filter(r => r.t === 'lawyer' || r.mode === 'sim' || r.skill === 'sim').length, cons = recent.filter(r => ['script', 'steal'].includes(r.t) && r.mode !== 'sim').length;
  if (weak) { const [who] = Object.entries(ALIENS).find(([, a]) => a.kind === weak.kind) || []; if (who) return { act: 'contact', face: ALIENS[who], head: `Work on ${lower(KINDS[weak.kind].name)}`, body: `You lost ${weak.lost} of ${weak.of} lately. The ${who} will test exactly that.` }; }
  return sim > cons ? { act: 'contact', face: ALIENS.Mur, head: 'Try some consecutive', body: 'You’ve done more simultaneous this week.' } : cons > sim ? { act: 'sim', head: 'Try some simultaneous', body: 'You’ve done more consecutive this week.' } : { act: 'contact', face: ALIENS.Orrun, head: 'Start with consecutive', body: 'Two sides, two languages, and only you in between.' };
}

function gamesView() {
  const all = docs(), next = nextUp(all), best = bestRound(all).row, back = owed(all, midnight()).length, rounds = simRounds(all), stands = scenePlays(all, 'witness'), last = rounds.at(-1), talks = scenePlays(all, 'contact'), rallies = rallyRuns(all), matches = stealRuns(all), lists = docketRuns(all), trials = talks.filter(p => p.trial).length, right = talks.filter(p => p.trial && p.turned == null).length, signed = talks.filter(p => p.level === SHOWS.contact.full).length;
  return `<header class="pad"><p class="date">Next for you</p><h1>${next.head}</h1><p>${next.body}</p>${button(next.act, 'Play now', 'main')}</header>
  <section>
    ${gameCard('rally', 'The rally', 'Consecutive, for your memory', rallies.length ? `Your longest is ${plural(longest(rallies), 'detail')} in one breath, in ${plural(rallies.length, 'rally', 'rallies')}.` : 'One sentence. It grows by one detail every time you keep it all.', NET)}
    ${gameCard('witness', 'Mock witness', 'Consecutive, on the stand', stands.length ? `${plural(stands.length, 'witness', 'witnesses')} so far. Your fullest jury: ${Math.max(...stands.map(p => p.level))} of 12.${callsIn(stands).length ? ` ${callsText(callsIn(stands)).split('.')[0]}.` : ' Lawyers now object to what’s on the record, and some are bluffing.'}` : 'They ramble and change their story, and a lawyer objects to your words. The jury hears only you.', face(PEOPLE['Doña Chela']))}
    ${gameCard('steal', 'Steal the point', 'Catch the error', matches.length ? `You’ve won ${matches.filter(x => caught(x.points) > x.points.length / 2).length} of ${plural(matches.length, 'match', 'matches')}, and caught ${caught(pointsIn(matches))} of ${pointsIn(matches).length} errors.` : `${RIVAL} interprets fast and changes one thing in every line. Catch it.`, face(PEOPLE[RIVAL]))}
    ${gameCard('docket', 'The docket', 'Consecutive, fresh every time', lists.length ? `${plural(lists.length, 'list')} so far.${back ? ` ${plural(back, 'missed term')} waiting for you.` : ''}` : 'Short matters, never the same list twice, built around terms you’ve missed.', GAVEL)}
    ${gameCard('contact', 'First contact', 'Consecutive, both ways', talks.length ? `${plural(talks.length, 'dispute')} so far, ${signed ? `${plural(signed, 'treaty', 'treaties')} signed` : 'no treaty yet'}. ${trials ? `${plural(right, 'right verdict')} in ${plural(trials, 'Butterfly trial')}.` : signed ? 'Ready for a Butterfly trial?' : ''}` : 'Aliens with treaties, hearings and grudges need an interpreter.', face((next.face || ALIENS.Ollo).art))}
    ${gameCard('sim', 'Simultaneous', 'Pick the case and the speed', last ? `Last time you kept ${last.of - last.lost} of ${last.of} at ${last.pace} words a minute${last.timed ? `, in range ${last.count('in')} of ${last.timed}` : ''}.` : 'Court speeches to interpret over, with your décalage timed.', PODIUM)}
    ${gameCard('lawyer', 'Runaway lawyer', 'Simultaneous, into Spanish', `${best ? `Your best is ${best} in a row.` : 'Can you keep up as it gets faster?'}${back ? ` ${plural(back, 'missed term')} to win back.` : ''}`, runner())}
    <p class="fine">Court terms you miss here come back in your daily cards, and hidden in later games. The scores come from your own marks.</p>
  </section>`;
}
