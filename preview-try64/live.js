// Your words on screen while you speak, the same box in every game. It shows only what the phone wrote, never what you should have said.
// A screen puts in liveBox(lang), and hands Listen.start showLive as its "hear". Drawing the screen again keeps the words, from Listen or from the text you give it.
const liveBox = (lang, text = Listen.guesses[0] || '') => `<p class="mywords" lang="${lang}" data-live>${esc(text)}</p>`;
function showLive(text) { const el = $('[data-live]'); if (!el) return; el.textContent = text; el.scrollTop = el.scrollHeight; } // the newest words stay in view
