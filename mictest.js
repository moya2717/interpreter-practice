// The microphone test: a line plays, you read a sentence, and it notes whether any words came. Each way of turning the microphone on gets two turns, mixed up.
// The first try only gets your phone's questions out of the way. If one way hears you every time, every game uses it from then on.
const MIC_LINE = 'What kind of work do you do?', MIC_READ = 'El testigo no reconoció al acusado.', GIVE_UP = 6000; // milliseconds after the microphone says it's on
const TURN_NAMES = { now: 'Right away', steady: 'Set up before the line', wait: 'After a second', open: 'Microphone opened first' }; // the quickest first: a tie goes to the first

function micView(m) {
  if (m.done) return `<header class="pad"><h1>${m.best ? 'Found one that hears you.' : 'None of them heard you every time.'}</h1><p>${m.best ? `“${TURN_NAMES[m.best]}” heard you both times, so every game uses it now.` : 'The games stay as they are. Send me the result and I’ll look for another way.'}</p></header>
  <section><ul class="log scores">${Object.keys(TURN_NAMES).map(w => `<li><b>${heardBy(m, w)} of 2</b><span>${TURN_NAMES[w]}</span></li>`).join('')}</ul>${button('miccopy', 'Copy the result for Claude', 'main')}${button('micend', 'Close', 'quiet')}</section>`;
  const step = m.tries.length, busy = Listen.live;
  return `<header class="pad"><p class="date">${button('micend', 'Stop', 'quiet')}<span>${step ? `Try ${step} of ${m.order.length - 1}` : 'Warming up'}</span></p><h1>${busy ? Listen.ready ? 'Read it aloud now.' : 'Wait for it…' : m.played ? 'Your turn.' : 'Play the line.'}</h1></header>
  <section><div class="card"><p class="big" lang="es">${MIC_READ}</p></div><div class="speak">${!m.played ? button('micplay', 'Play the line', 'main') : button('micread', !busy ? 'Turn on the microphone' : Listen.ready ? 'Reading…' : 'Turning it on…', busy ? 'live' : 'main')}<p data-heard role="status">${busy ? '' : !step && !m.played ? 'Your phone may ask to use the microphone. Allow it.' : m.last || ''}</p></div></section>`;
}
const heardBy = (m, way) => m.tries.slice(1).filter(t => t.way === way && t.heard).length;

function micPlay() {
  const m = S.mic, clip = Voice.clips[`en:${MIC_LINE}`], on = () => { if (S.mic === m) { m.played = true; draw(); } };
  Mic.trying = m.order[m.tries.length]; Mic.ready(); clip ? Voice.play(clip, null, on, on) : on();
}
function micRead() {
  const m = S.mic, t = { way: m.order[m.tries.length], heard: false }; if (Listen.live) return; let loudest = null, late;
  const meter = setInterval(() => { const l = Recorder.room && Recorder.level(); if (l != null) loudest = Math.max(loudest ?? 0, l); }, 100);
  const next = why => { // the same end whether words came or not
    clearInterval(meter); clearTimeout(late); if (S.mic !== m) return; Listen.cancel(); Object.assign(t, { why, loudest: loudest?.toFixed(2), how: Listen.how }); m.tries.push(t); m.played = false; m.last = t.heard ? 'It heard you.' : 'No words that time.';
    if (m.tries.length === m.order.length) { m.done = true; m.best = Object.keys(TURN_NAMES).find(w => heardBy(m, w) === 2); if (m.best) Local.set('turn', m.best); Mic.trying = null; Local.set('mictest', micText(m)); }
    draw();
  };
  Listen.start('es', {
    changed() { if (Listen.ready && !t.on) { t.on = true; clearTimeout(late); late = setTimeout(() => next('no words'), GIVE_UP); } draw(); },
    hear(text) { const el = $('[data-heard]'); if (el) el.textContent = text; t.words = text; if (!t.heard && wordsRight(text, MIC_READ) > 2) { t.heard = true; clearTimeout(late); late = setTimeout(() => next('heard'), 800); } },
    done: () => next('stopped'), fail: next,
  });
  late = setTimeout(() => next('never on'), 2 * GIVE_UP); draw();
}
const micText = m => `Microphone test, version ${VERSION}, best: ${m.best || 'none'}\n${navigator.userAgent}\n${m.tries.map((t, n) => `${n || 'warm-up'}. ${t.way}, ${t.heard ? 'HEARD' : 'nothing'}, ${t.why}, loudest ${t.loudest ?? 'not measured'}, ${t.how.log.join(' | ')}, “${t.words || ''}”`).join('\n')}`;
const micActs = {
  micstart() { const ways = Object.keys(TURN_NAMES); S.mic = { order: ['open', ...shuffle(ways), ...shuffle(ways)], tries: [] }; go({}); }, micplay: micPlay, micread: micRead,
  micend() { Listen.cancel(); Voice.hush(); S.mic = Mic.trying = null; go({}); },
  miccopy(_, el) { navigator.clipboard.writeText(micText(S.mic)).then(() => el.textContent = 'Copied. Paste it to Claude.', () => el.textContent = 'Copying isn’t allowed here'); },
};
