// They talk back. Once a line is marked, whoever heard you says something short, out loud and in a bubble. What they say comes from replies.txt.
// Nobody talks while you interpret. A reply starts in your own tap, your next tap cuts it short, and it follows your marks without ever changing them.
for (const talk of Object.values(REPLIES)) talk.tape = tape(talk.file);
const talkOf = r => r.kind === 'lawyer' ? 'lawyer' : sceneOf(r) ? stage(sceneOf(r)) : isSim(r) ? 'sim' : isSight(r) && scriptOf(r.now.n)?.story ? 'contact' : r.now?.mode;
const loadTalk = r => REPLIES[talkOf(r)]?.tape.load();

const HOT = 3; // so many clean lines in a row set the scene on fire, and losing as many details at once shakes it
function marked(r, streak, lost = 0) { r.streak = streak; r.fx = streak ? streak % HOT ? '' : 'burst' : lost >= HOT ? 'quake' : ''; return streak ? r.fx ? 'hot' : 'clean' : r.fx ? 'bad' : 'miss'; }
const heat = r => `${r.streak >= HOT ? 'hot' : ''} ${r.fx || ''}`;

const lately = []; // whatever was said longest ago comes next
function answerBack(r, who, mood, lang = 'en') {
  const own = REPLIES[talkOf(r)].says[lang][who], [text, ...cut] = shuffle(own[mood]).sort((a, b) => lately.lastIndexOf(a[0]) - lately.lastIndexOf(b[0]))[0];
  lately.push(text); r.reply = { who, lang, text, cut };
}
function talkBack(pitch = 1) {
  const { tape } = REPLIES[talkOf(S.run)]; if (tape.sound) tape.play([S.run.reply.cut], pitch, { deep: true, begun: () => Voice.light($('.speaks')), otherwise() {} });
}
// What someone says right before the next line, as one sound with it, so a single tap starts both.
const before = r => { const { sound } = REPLIES[talkOf(r)]?.tape || {}; return r.reply && sound ? [sound.slice(...r.reply.cut)] : []; };
function lastWord(who, mood, lang) { if (S.run.phase !== 'end') return; answerBack(S.run, who, mood, lang); go({}); talkBack(); } // on the last screen, unless the day's plan goes straight on
const mostly = ({ lost, of }) => lost * 5 <= of ? 'clean' : 'miss';

// tail: where in the scene the speaker sits, in hundredths of its width
const says = (r, tail, art = '') => r.reply ? `<div class="says ${art ? 'with' : ''}" style="--tail:${tail}%"><p lang="${r.reply.lang}">${esc(r.reply.text)}</p>${art}</div>` : '';
