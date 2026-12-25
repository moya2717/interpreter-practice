// Shows whether your voice is being recorded, in plain words, with a bar that moves only with the sound the microphone picks up.
const LOUD = -50, HUSH = 5000; // decibels that count as sound, and how long it may be quiet before the sign says so
function micState(off, quiet) {
  if (!Recorder.live) return ['off', off];
  if (!Recorder.open()) return ['lost', 'The microphone stopped. A call or another app may have taken it.'];
  const level = Recorder.level(); if (level == null) return ['blind', 'Recording. This phone can’t show how loud you are.'];
  return Date.now() - Recorder.sound < HUSH ? ['on', 'Recording. Sound is coming in.', level] : ['quiet', quiet, level];
}
function micSign(off, quiet = 'No sound is coming in. If you’re speaking, it isn’t being recorded.') {
  const [state, text, level = 0] = micState(off, quiet);
  return `<div class="mic" data-state="${state}" data-mic data-off="${esc(off)}" data-quiet="${esc(quiet)}"><p>${esc(text)}</p><i aria-hidden="true"><b style="width:${level * 100}%"></b></i></div>`;
}
setInterval(() => {
  const el = $('[data-mic]'); if (!el) return; const [state, text, level = 0] = micState(el.dataset.off, el.dataset.quiet), words = el.querySelector('p');
  if (words.textContent !== text) { words.textContent = text; el.dataset.state = state; }
  el.querySelector('b').style.width = level * 100 + '%';
}, 100);

// Nobody touches the phone while reading or interpreting, and a locked screen would cut off the clock and the recording.
const Awake = {
  async hold() { if (!this.lock || this.lock.released) try { this.lock = await navigator.wakeLock.request('screen'); } catch {} },
  let() { this.lock?.release(); this.lock = null; },
};
