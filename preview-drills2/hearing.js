// Which Spanish setting and which microphone your phone hears you best with: read five lines aloud and count the words that come back right.
const READ = ['La orden de arresto se firmó el trece de marzo.', 'El fiscal pidió una fianza de dos mil trescientos dólares.', 'El testigo no reconoció al acusado.', 'La jueza dictó la sentencia después del veredicto.', 'Mi cuñado manejaba la troca cuando lo paró la policía.'];
const MICS = { phone: 'Phone', head: 'Headphones' };
// The words of a line that came back, in the same order.
function wordsRight(text, line) {
  return shared(tokens(line, 'es'), tokens(text, 'es'));
}
const OF = READ.reduce((n, line) => n + tokens(line, 'es').length, 0), rounds = () => Local.get('hearing') || [];

function hearingView() {
  const h = S.hearing ||= { ear: Listen.tongue('es'), mic: 'phone' }, done = rounds().slice().sort((a, b) => b.right - a.right), now = Listen.tongue('es');
  const line = h.last ? `<p class="note">The line before: ${h.last.right} of ${h.last.of} words. It heard “${esc(h.last.text)}”.</p>` : '';
  if (h.at != null && byKeys()) return `<header class="pad"><p class="date">${button('hearingstop', 'Stop', 'quiet')}<span>Line ${h.at + 1} of ${READ.length}</span></p><h1>Read it aloud.</h1></header>
  <section><div class="card"><p class="big" lang="es">${READ[h.at]}</p></div>${keyBox('es', 'hearingtyped')}${line}</section>`;
  if (h.at != null) return `<header class="pad"><p class="date">${button('hearingstop', 'Stop', 'quiet')}<span>Line ${h.at + 1} of ${READ.length}</span></p><h1>Read it aloud.</h1><p>Spanish, ${EARS[h.ear]}. ${h.mic === 'phone' ? 'The phone’s own microphone.' : 'Your headphones’ microphone.'}</p></header>
  <section><div class="card"><p class="big" lang="es">${READ[h.at]}</p></div><div class="speak">${button('hearingread', !Listen.live ? 'Start reading' : Listen.ready ? 'Done reading' : 'Wait for the microphone', Listen.live ? 'live' : 'main')}<p data-heard>${Listen.quiet ? 'No words yet. If you’re already reading, tap Done and try this line again.' : ''}</p></div>
  ${line}</section>`;
  return `<header class="pad"><h1>What hears you best?</h1><p>Read five short lines, once for each setting you want to compare. It takes about a minute, and I count the words your phone gets right.</p></header>
  <section>${byKeys() ? '<p>You answer with your keyboard’s microphone, so these settings don’t change your answers. The lines go through your keyboard too.</p>' : `<h3>Spanish as spoken in</h3><div class="two">${Object.entries(EARS).map(([k, v]) => button('hearingear', v, h.ear === k ? 'on' : 'plain', k)).join('')}</div>
    <h3>Microphone</h3><div class="two">${Object.entries(MICS).map(([k, v]) => button('hearingmic', v, h.mic === k ? 'on' : 'plain', k)).join('')}</div>
    <p>${h.mic === 'phone' ? 'Disconnect your headphones first, because an iPhone listens through them whenever they’re connected. Hold the phone a hand’s length from your mouth.' : 'Connect your headphones first. Your iPhone then listens through them.'}</p>`}
    ${button('hearingstart', 'Start', 'main')}
    ${done.length ? `<h2>So far</h2><ul class="log scores">${done.map(x => `<li><b>${x.right} of ${OF}</b><span>${x.ear === 'keys' ? 'Keyboard’s microphone' : `${EARS[x.ear]}, ${lower(MICS[x.mic])}`}</span><i>${x.ear === 'keys' || byKeys() ? '' : x.ear === now ? 'Your setting now' : button('hearinguse', 'Use this Spanish', 'link', x.ear)}</i></li>`).join('')}</ul><p>A word or two either way is chance, so do a round twice before you trust a small gap.</p>` : `<p>Your answers use ${EARS[now]} now.</p>`}
    ${button('tab', 'Back to Progress', 'quiet', 'progress')}</section>`;
}
function readLine(text) {
  const h = S.hearing; h.last = { text, right: wordsRight(text, READ[h.at]), of: tokens(READ[h.at], 'es').length }; h.right += h.last.right;
  if (++h.at < READ.length) return go({});
  Local.set('hearing', [...rounds(), { ear: byKeys() ? 'keys' : h.ear, mic: h.mic, right: h.right, day: iso() }].slice(-12)); h.at = null; go({}); say(`${h.right} of ${OF} words right.`);
}
const hearingActs = {
  hearingtyped() { const text = saidInBox(); if (text) readLine(text); },
  hearing: () => go({ tab: 'hearing' }), hearingear(k) { S.hearing.ear = k; draw(); }, hearingmic(k) { S.hearing.mic = k; draw(); },
  hearingstart() { Object.assign(S.hearing, { at: 0, right: 0, last: null }); go({}); }, hearingstop() { Listen.cancel(); S.hearing.at = null; go({}); },
  hearinguse(k) { Local.set('ear', k); draw(); say(`Your Spanish answers now use ${EARS[k]}.`); },
  hearingread() {
    const h = S.hearing; if (Listen.live) { $('[data-do=hearingread]').textContent = 'One moment…'; return Listen.stop(); }
    const here = () => S.tab === 'hearing' && S.hearing === h && h.at != null;
    Listen.start('es', {
      changed: draw, hear: text => { const el = $('[data-heard]'); if (el) el.textContent = text; },
      done([text]) { if (here()) readLine(text); },
      fail(why) { if (!here()) return; Answers.unheard(why, h.ear, { kind: 'reading check', at: h.at }); draw(); say(/language/.test(why) ? 'Your phone can’t use this Spanish. Pick another one.' : /not-allowed/.test(why) ? 'Your phone won’t let this app use the microphone.' : 'The microphone gave me no words. Read the line once more.'); },
    }, h.ear);
    draw();
  },
};
