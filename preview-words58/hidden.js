// The words you slip on come back hidden in whatever you play next. Nothing tells you while you play. You find out at the end.
const termsIn = (n, lines = Object.keys(scriptOf(n).lines)) => [...new Set(lines.flatMap(i => details(n, i).map(d => d.term)).filter(Boolean))];
function hiding() { // for a story, the missed words it would bring back
  const owe = owed(docs(), midnight()); return (n, lines) => termsIn(n, lines).filter(key => owe.includes(key));
}
// How much sooner a story comes up when it hides a word you missed: ahead of one you haven't played yet.
const PULL = 1.5, pulling = () => { const hides = hiding(); return n => hides(n).length ? PULL : 0; };
const conceal = r => r.hidden = hiding()(r.now.n, r.lines);

const listed = words => words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0];
function cameBack(x) {
  const held = (S.run?.hidden || []).filter(key => x.kept.includes(key)), them = held.length > 1 ? 'them' : 'it';
  return held.length ? `<p class="note">You’d missed ${listed(held.map(key => `<b>${esc(term(key).en)}</b>`))} before, so I hid ${them} in here. This time you kept ${them}.</p>` : '';
}
// The end of every game: the words that came back, and the ones you lost, which count as missed cards.
const wonBack = x => cameBack(x) + (x.dropped.length ? `<h3>Court words to win back</h3>${termList(x.dropped)}<p class="after">They join your daily cards, and come back hidden in later games.</p>` : '');
