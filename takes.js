// What you said, kept on this phone until you've marked it, so closing the app loses nothing. It never goes into a copy of your entries. Each shelf has its own place.
const shelf = name => ({
  kept: {}, // the ones from since the app opened, in case the phone won't store them
  open() {
    return this.db ||= new Promise((ok, no) => {
      const asked = indexedDB.open(name, 1);
      asked.onupgradeneeded = () => asked.result.createObjectStore('takes'); asked.onsuccess = () => ok(asked.result); asked.onerror = () => no(asked.error);
    });
  },
  async ask(mode, what) {
    const db = await this.open();
    return new Promise((ok, no) => { const work = db.transaction('takes', mode), asked = what(work.objectStore('takes')); work.oncomplete = () => ok(asked.result); work.onerror = work.onabort = () => no(work.error); });
  },
  async put(key, take) { const blob = this.kept[key] = await take; try { const bytes = await blob.arrayBuffer(); await this.ask('readwrite', all => all.put({ bytes, type: blob.type }, key)); } catch {} },
  async get(key) { if (this.kept[key]) return this.kept[key]; try { const { bytes, type } = await this.ask('readonly', all => all.get(key)); return this.kept[key] = new Blob([bytes], { type }); } catch { return null; } },
  async remove(key) { delete this.kept[key]; try { await this.ask('readwrite', all => all.delete(key)); } catch {} },
  async clear() { this.kept = {}; try { await this.ask('readwrite', all => all.clear()); } catch {} },
});
const Takes = shelf('interpreter-takes'); // a mock exam
