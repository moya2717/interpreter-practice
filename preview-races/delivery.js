// The delivery check: your own recording, measured on your phone. It finds the long pauses by itself.
// Ums and restarts are yours to count while you listen, because a phone can't hear those reliably.
const LONG = 2; // seconds of silence that a listener notices
function pausesIn(sound, rate) {
  const step = Math.round(rate / 50), loud = Array.from({ length: Math.floor(sound.length / step) }, (_, i) => { let sum = 0; for (let j = i * step; j < (i + 1) * step; j++) sum += sound[j] * sound[j]; return 10 * Math.log10(sum / step + 1e-9); });
  const ranked = [...loud].sort((a, b) => a - b), quiet = ranked[Math.floor(loud.length * .1)], voice = ranked[Math.floor(loud.length * .9)]; if (!(voice - quiet > 8)) return null; // nothing to tell apart
  const over = loud.map(l => l > quiet + (voice - quiet) * .4), speaking = over.map((_, i) => over.slice(Math.max(0, i - 2), i + 3).filter(Boolean).length >= 3); // a click isn't a word
  const first = speaking.indexOf(true), last = speaking.lastIndexOf(true), pauses = []; if (first < 0) return null;
  for (let i = first, from = first; i <= last; i++) if (speaking[i]) { if ((i - from) / 50 >= LONG) pauses.push({ at: from / 50, sec: Math.round((i - from) / 5) / 10 }); from = i; }
  return { sec: (last - first) / 50, pauses };
}
async function checkDelivery() {
  const r = S.run; let sound; try { sound = await Recorder.read(); } catch { return say('I couldn’t read the recording.'); }
  const found = Recorder.check = pausesIn(sound.getChannelData(0), sound.sampleRate); if (!found) { Recorder.check = null; return say('There’s too much noise in the recording to find the pauses.'); }
  const d = r.delivery ||= { sec: 0, pauses: 0, ums: 0, restarts: 0 }; d.sec = Math.round(d.sec + found.sec); d.pauses += found.pauses.length; keep(); draw();
}

/* Screens ------------------------------------------------------------------ */

// Your recording, wherever there is one to listen back to.
function listenBack(r) {
  if (!Recorder.url) return '';
  const player = `<audio controls src="${Recorder.url}"></audio>`, found = Recorder.check; if (!found) return `${player}${button('delivery', 'Check my delivery', 'small')}`;
  const tally = (key, name) => `<div class="tallies"><button class="plain" data-do="heardone" data-arg="${key}">${name} <output>${r.delivery[key]}</output></button>${button('notone', 'Take one back', 'link', key)}</div>`;
  return `<div class="card delivery">${player}<p><b>${found.pauses.length ? plural(found.pauses.length, 'long pause') : 'No long pauses'}</b> in ${clock(found.sec)}. ${found.pauses.length ? `Each one lasted ${LONG} seconds or more, so a listener notices it.` : 'You kept going, and that sounds sure.'}</p>
    ${found.pauses.length ? `<div class="chips">${found.pauses.map(p => button('hearpause', `${clock(p.at)}, ${p.sec} s`, 'plain', p.at)).join('')}</div>` : ''}
    <p>Listen back, and tap each time you hear one of these. I can’t hear them reliably, so they’re yours to count.</p>${tally('ums', 'Um or eh')}${tally('restarts', 'Restart')}</div>`;
}
const deliveryText = d => `In ${clock(d.sec)} of speaking: ${plural(d.pauses, 'long pause')}, ${plural(d.ums, 'um')} and ${plural(d.restarts, 'restart')}.`;
function deliveryStats(all) {
  const plays = runs(all).filter(r => r.delivery), slips = d => (d.pauses + d.ums + d.restarts) / Math.max(1, d.sec / 60), top = Math.max(1, ...plays.map(p => slips(p.delivery)));
  return plays.length ? `<h2>Delivery</h2><p>Long pauses, ums and restarts, for each minute you spoke. Lower is smoother.</p><ul class="rows">${plays.slice(-7).map(p => `<li><b>${short(p.day)}</b><span>${clock(p.delivery.sec)}</span>${bar([[slips(p.delivery), 'b']], top)}<i>${slips(p.delivery).toFixed(1)} a minute</i></li>`).join('')}</ul>` : '';
}
const count = (key, by) => { const d = S.run.delivery; d[key] = Math.max(0, d[key] + by); keep(); $(`[data-arg="${key}"] output`).textContent = d[key]; }; // no redraw, so the recording keeps playing
const deliveryActs = { delivery: checkDelivery, heardone: key => count(key, 1), notone: key => count(key, -1), hearpause: (at, el) => Recorder.hear(+at - 2, +at + 6, { begun: () => (Voice.lit = el).classList.add('speaking') }) };
