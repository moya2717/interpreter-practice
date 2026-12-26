// A copy holds your entries and, under "phone", what this phone keeps beside them: the words it misheard, your own wordings, wrong marks, book cases and settings.
const LISTS = ['misheard', 'mine', 'answers', 'unheard', 'hearing', 'cases'], SETTINGS = ['voice', 'speed', 'sight', 'ear', 'listen', 'listened', 'rival', 'since'];
const Backup = {
  phone: () => Object.fromEntries([...LISTS, ...SETTINGS].map(k => [k, Local.get(k)]).filter(([, v]) => v != null)),
  text: () => JSON.stringify({ ...Store.all(), phone: Backup.phone() }, null, 1),
  size: () => Object.keys(Store.all()).length + LISTS.reduce((n, k) => n + (Local.get(k) || []).length, 0),

  // Adds only what isn't here yet, and never replaces anything. Says how much came in, or throws when the phone didn't keep it all.
  add({ phone = {}, ...entries }) {
    const mine = Store.all(), before = Backup.size(), put = {};
    const fresh = Object.entries(entries).filter(([id, d]) => d && typeof d === 'object' && !Array.isArray(d) && /^(step|extra|note|word|hours)-[\w-]+$|^class$/.test(id) && !mine[id]);
    for (const k of LISTS) {
      const here = Local.get(k) || [], has = new Set(here.map(x => JSON.stringify(x))), more = (Array.isArray(phone[k]) ? phone[k] : []).filter(x => x && typeof x === 'object' && !has.has(JSON.stringify(x)));
      if (more.length) put[k] = [...more, ...here];
    }
    for (const k of SETTINGS) if (phone[k] != null && typeof phone[k] !== 'object' && Local.get(k) == null) put[k] = phone[k];
    fresh.forEach(([id, d]) => Store.save(id, d)); Object.entries(put).forEach(([k, v]) => Local.set(k, v));
    if (!fresh.every(([id]) => Local.get('waiting')?.[id]) || !Object.entries(put).every(([k, v]) => JSON.stringify(Local.get(k)) === JSON.stringify(v))) throw new Error('Your phone has no room for all of this. Keep the old app and its entries.');
    return { added: Backup.size() - before, learned: Object.keys(put).length > 0 };
  },
};
