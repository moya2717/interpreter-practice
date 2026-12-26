// The ladder in Steal the point: five opponents, each in a harder court and each with one habit, then the boss. Beating one opens the next.
// also: a case of the boss's that they only use to correct you, so nobody hears it in the wrong voice. All of them are invented.
const LADDER = [
  { id: 'buzz', name: 'Buzz Tillman', face: 'Buzz', they: ['he', 'him', 'his'], court: 'Traffic court', level: 'easy', habit: 'Rushes, and gets numbers, dates and streets wrong.', also: 'yellow', repeats: 2, color: '#ffc83d', dark: '#2e2200' },
  { id: 'penny', name: 'Penny Drop', face: 'Penny', they: ['she', 'her', 'her'], court: 'First appearance', level: 'easy', habit: 'Drops the small words, like “not”, “only” and “until”.', also: 'plea', repeats: 2, color: '#4ff0b8', dark: '#04261f' },
  { id: 'velvet', name: 'Victor Velvet', face: 'Velvet', they: ['he', 'him', 'his'], court: 'Protective order hearing', level: 'medium', habit: 'Turns threats and insults into something polite.', also: 'texts', repeats: 2, color: '#b18cff', dark: '#1c0838' },
  { id: 'amy', name: 'Amy Ghost', face: 'Amy', they: ['she', 'her', 'her'], court: 'Drug trial', level: 'medium', habit: 'False friends and street words that sound right and aren’t.', also: 'night', repeats: 1, color: '#9ff0ff', dark: '#071f33' },
  { id: 'quill', name: 'Sterling Quill', face: 'Quill', they: ['he', 'him', 'his'], court: 'Felony trial', level: 'hard', habit: 'Legal terms that are almost right.', also: 'ring', repeats: 1, color: '#ff4d9a', dark: '#2a0620' },
  { id: 'you', face: 'Rival', they: ['he', 'him', 'his'], court: 'The boss, 10 rounds', level: 'boss', habit: 'Every trick there is. Some lines he gets right, and accusing him then costs you the point.', repeats: 1, color: RED, dark: '#3a0413' },
];
const BOSS = LADDER.at(-1), foeOf = x => LADDER.find(f => f.id === x?.foe) || BOSS; // before the ladder, every fight was against the boss
const nameOf = foe => esc(foe.name || Local.get('rival') || 'Evil You'); // the name you give the boss stays on your phone
const fightsWith = (fights, foe) => fights.filter(p => foeOf(p) === foe), tallyOf = fights => { const won = fights.filter(p => p.end.won).length; return [won, fights.length - won]; };
const beaten = (fights, foe) => fightsWith(fights, foe).some(p => p.end.won && p.foe), isOpen = (fights, foe) => LADDER.slice(0, LADDER.indexOf(foe)).every(f => beaten(fights, f)); // p.foe: a win over the boss before the ladder counts in your record, and the ladder is still there to climb
const nextFoe = fights => LADDER.find(f => !beaten(fights, f)) || BOSS;

function ladderPick() {
  const fights = fightsIn(stealRuns(docs())), next = nextFoe(fights), up = LADDER.indexOf(next);
  const card = foe => { const [w, l] = tallyOf(fightsWith(fights, foe)), open = isOpen(fights, foe); return pickCard({ act: 'fight', arg: foe.id, art: face(cast(foe.face, beaten(fights, foe) ? 'beaten' : undefined)), color: foe.color, dark: foe.dark, level: foe.level, where: foe.court, name: nameOf(foe), line: foe.habit, note: w + l ? `You ${w}, ${foe.they[1]} ${l}` : '', locked: !open && `Beat ${nameOf(LADDER[LADDER.indexOf(foe) - 1])} first`, next: foe === next }); };
  return pickView('Steal the point', beaten(fights, BOSS) ? 'You’ve beaten them all. Pick anyone for a rematch.' : up ? `${plural(up, 'opponent')} down, ${LADDER.length - up} to go.` : 'Five opponents, then the boss. Beat one to open the next.', button('fight', `Fight ${nameOf(next)}`, 'main', next.id), LADDER.map(card)) + nameForm();
}
