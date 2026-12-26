// Your own computer at home writes down what you said in a hard round. It gets the sound in pieces while you still speak, so most of it is written by the time you stop.
// Its name and code are typed once, on this phone, and stay here. A round waits on this phone until its words are back, so a computer that's off, or an app that's closed, loses nothing.
const PIECE = 5000, POLL = 3000, RETRY = 15000; // milliseconds: between pieces, between questions, and before trying a computer that didn't answer again
const Mini = {
  rounds: [], sounds: shelf('interpreter-rounds'), changed() {}, written() {}, // written(round) is told when its words are in
  get set() { return Local.get('mini'); },
  async ask(method, path, body, { computer, code } = this.set) {
    const answer = await fetch(`https://${computer}:8443${path}`, { method, body, headers: { 'X-Code': code, ...(body ? { 'Content-Type': 'application/octet-stream' } : {}) }, signal: AbortSignal.timeout(20000) });
    if (answer.status === 204 || answer.status === 404) return null; if (!answer.ok) throw new Error(answer.status === 403 ? 'code' : 'answer'); return answer.json();
  },
  async connect(computer, code) { // only one that answers is kept
    const set = { computer: computer.trim().toLowerCase().replace(/^https?:\/\/|(:\d+)?\/*$/g, ''), code: code.trim().toLowerCase() }; if (!/^[a-z\d-]+(\.[a-z\d-]+)+$/.test(set.computer) || !set.code) throw new Error('name');
    await this.ask('GET', '/', undefined, set); Local.set('mini', set); this.away = ''; this.work();
  },
  leave() { Local.set('mini', null); this.changed(); },

  // A round from its first second to its words. "about" is what the game needs to read them later.
  begin() { const round = { name: crypto.randomUUID(), sound: new Blob([]), have: 0, whole: false, told: false }; this.rounds.push(round); return round; },
  piece(round, data) { if (round.whole) return; round.sound = new Blob([round.sound, data], { type: data.type }); this.work(); },
  async end(round, about) { Object.assign(round, { whole: true, about }); this.note(); this.work(); await this.sounds.put(round.name, round.sound); if (round.words) this.sounds.remove(round.name); },
  forget(round) { this.rounds = this.rounds.filter(r => r !== round); this.note(); if (!round.words) this.done(round); }, // one with its words is already gone from both
  done(round) { this.sounds.remove(round.name); if (this.set) this.ask('DELETE', `/rounds/${round.name}`).catch(() => {}); }, // neither the phone nor the computer keeps the sound
  find(name) { return this.rounds.find(r => r.name === name); },
  note() { Local.set('rounds', this.rounds.filter(r => r.whole).map(({ name, about, words }) => ({ name, about, words }))); this.changed(); },
  async open() { // rounds from before the app was closed
    const all = Local.get('rounds') || []; if (!all.length) return;
    for (const kept of all) { const sound = kept.words ? null : await this.sounds.get(kept.name); if (kept.words || sound) this.rounds.push({ ...kept, sound, have: 0, whole: true, told: false }); }
    this.note(); this.work(); const ready = this.rounds.filter(r => r.words); if (ready.length) this.written(ready.at(-1));
  },

  // One thing at a time, for as long as there's something to send or to wait for. A round you're still speaking goes first.
  async work() {
    clearTimeout(this.next); const waiting = this.rounds.filter(r => !r.words && !r.trouble); if (this.busy || !this.set || !waiting.length) return; this.busy = true; let wait = POLL;
    try { for (const round of waiting.sort((a, b) => a.whole - b.whole)) await this.step(round); this.away = ''; } catch (e) { this.away = e.message === 'code' ? 'code' : 'off'; wait = RETRY; }
    this.busy = false; this.changed(); this.next = setTimeout(() => this.work(), wait);
  },
  async step(round) {
    while (round.have < round.sound.size || round.whole && !round.told) { // the computer says how much it has, and after a restart that's nothing
      const { sound, whole, have } = round, now = await this.ask('PUT', `/rounds/${round.name}?from=${have}${whole ? '&last' : ''}`, sound.slice(have));
      round.told = whole && now.have === sound.size; round.have = now.have; if (!whole) return;
    }
    if (!round.whole) return; const news = await this.ask('GET', `/rounds/${round.name}`); if (!this.rounds.includes(round)) return;
    if (!news) Object.assign(round, { have: 0, told: false }); else if (news.trouble) round.trouble = true; else if (news.words) { Object.assign(round, { words: news.words, sound: null }); this.note(); this.done(round); this.written(round); } else round.upto = news.written;
  },
  again(round) { Object.assign(round, { have: 0, told: false, trouble: false }); this.work(); },
};
addEventListener('online', () => Mini.work()); document.addEventListener('visibilitychange', () => document.hidden || Mini.work());
