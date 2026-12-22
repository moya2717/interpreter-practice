// Saves one small document per finished step, note or word, in your own private part of the page's database.
// Anything not yet saved waits on this device and goes up by itself.
const Local = {
  get(k) { try { return JSON.parse(localStorage.getItem('interpreter.' + k)); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem('interpreter.' + k) : localStorage.setItem('interpreter.' + k, JSON.stringify(v)); } catch {} },
};

const Store = {
  saved: {}, waiting: Local.get('waiting') || {}, trial: {}, state: 'opening', changed() {},

  all() {
    const docs = { ...this.saved, ...this.trial };
    for (const [id, d] of Object.entries(this.waiting)) d ? docs[id] = d : delete docs[id];
    return docs;
  },

  async open() {
    try {
      const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]);
      const me = await user?.id();
      if (!db || !me) return this.set('off');
      this.mine = db.collection('data/users/' + me);
      const late = setTimeout(() => this.set('late'), 10000);
      this.mine.onSnapshot(snap => {
        this.saved = Object.fromEntries(snap.docs.map(d => [d.id, d.data()]));
        if (!snap.metadata.fromCache) { clearTimeout(late); if (this.state !== 'stuck') this.state = 'ok'; }
        this.changed();
      }, () => { clearTimeout(late); this.set('off'); });
      this.send();
    } catch { this.set('off'); }
  },

  save(id, data) { this.waiting[id] = data; Local.set('waiting', this.waiting); this.changed(); this.send(); },
  remove(id) { this.save(id, null); },
  set(state) { this.state = state; this.changed(); },

  async send() {
    if (!this.mine || this.sending) return;
    this.sending = true;
    try {
      for (let id; (id = Object.keys(this.waiting)[0]);) {
        const data = this.waiting[id], doc = this.mine.doc(id);
        await (data ? doc.set(data) : doc.delete());
        if (data) this.saved = { ...this.saved, [id]: data }; else { this.saved = { ...this.saved }; delete this.saved[id]; }
        if (this.waiting[id] === data) delete this.waiting[id];
        Local.set('waiting', this.waiting);
      }
      if (this.state === 'stuck') this.set('ok');
    } catch { this.set('stuck'); }
    this.sending = false;
  },
};
addEventListener('online', () => Store.send());
document.addEventListener('visibilitychange', () => document.hidden || Store.send());
setInterval(() => Store.send(), 20000);
