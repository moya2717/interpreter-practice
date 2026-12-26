// North Carolina's levels, from its courts' Standards for Language Access Services of July 24, 2024, section 12.7. A level also takes paperwork that no score shows.
// Each part passes or fails by itself, so there is no overall score here either.
const UNITS = { sight: 50, cons: 90, sim: 75 }, SIGHTS = 17; // scored phrases in each part, and the fewest in each of the two sight documents: 65% of 25
const RANKS = {
  a1: { name: 'Level A1 range', who: 'Master Certified', why: 'Every part reaches 80%.' },
  a2: { name: 'Level A2 range', who: 'Certified', why: 'Every part reaches 70%.' },
  b: { name: 'Level B range', who: 'Conditionally Qualified', why: 'Two of your three parts reach 70%.' },
  near: { name: 'Close to Level B', who: '', why: 'One part reaches 70% and the others are above 60%. The courts’ text doesn’t say how they treat that mix.' },
  none: { name: 'Not at Level B yet', who: '', why: 'Level B takes 70% in two of the three parts, or at least 61% in all three.' },
};
const partsKept = ([into, out, cons, sim]) => ({ sight: into + out, cons, sim });
const reaches = (kept, part, percent) => kept[part] * 100 >= UNITS[part] * percent;
function rankOf(scores) {
  const kept = partsKept(scores), at = percent => Object.keys(UNITS).filter(part => reaches(kept, part, percent)).length, sights = Math.min(scores[0], scores[1]) >= SIGHTS;
  if (at(80) === 3 && sights) return 'a1'; if (at(70) === 3 && sights) return 'a2';
  if (at(70) >= 2 || at(61) === 3 && !at(70)) return 'b';
  return at(61) === 3 ? 'near' : 'none';
}
const whyRank = scores => rankOf(scores) === 'b' && Object.keys(UNITS).filter(part => reaches(partsKept(scores), part, 70)).length < 2 ? 'All three parts are between 61% and 69%.' : RANKS[rankOf(scores)].why;
// How many more phrases each part needs for a level. Level B needs the two parts that are closest.
function missing(scores, level) {
  const kept = partsKept(scores), percent = level === 'a1' ? 80 : 70, need = Object.keys(UNITS).map(part => [part, Math.max(0, Math.ceil(UNITS[part] * percent / 100) - kept[part])]);
  if (level === 'b') return need.sort((a, b) => a[1] - b[1]).slice(0, 2).filter(([, n]) => n);
  need[0][1] = Math.max(need[0][1], Math.max(0, SIGHTS - scores[0]) + Math.max(0, SIGHTS - scores[1])); return need.filter(([, n]) => n);
}
if (typeof module === 'object') module.exports = { rankOf, missing };
