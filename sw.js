// Keeps the app working with no signal. Raise VERSION with every change so phones pick it up.
const VERSION = 'interpreter-v48', RECORDINGS = 'recordings-3'; // raise RECORDINGS only when say.json changes
const FILES = ['./', 'index.html', 'app.css', 'scenery.css', 'plan.js', 'speeches.js', 'contact.js', 'witness.js', 'rallies.js', 'matches.js', 'exchanges.js', 'papers.js', 'exams.js', 'court.js', 'words.js', 'stats.js', 'store.js', 'sound.js', 'english.js', 'synonyms.js', 'misheard.js', 'listen.js', 'meter.js', 'match.js', 'exact.js', 'closer.js', 'faces.js', 'help.js', 'feedback.js', 'lawyer.js', 'scene.js', 'hidden.js', 'tricks.js', 'missed.js', 'cases.js', 'objection.js', 'rally.js', 'pick.js', 'ladder.js', 'steal.js', 'docket.js', 'delivery.js', 'follow.js', 'sight.js', 'sim.js', 'takes.js', 'levels.js', 'exam.js', 'hearing.js', 'mictest.js', 'scenery.js', 'trust.js', 'games.js', 'course.js', 'records.js', 'backup.js', 'app.js', 'manifest.webmanifest', 'gym-180.png', 'gym-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Up to December 25 some recordings had a label in front, so their lines started in the wrong place. Any kept from then goes, and comes again when it's needed.
const labeled = async () => { const cache = await caches.open(RECORDINGS); for (const r of await cache.keys()) if (r.url.endsWith('.mp3') && String.fromCharCode(...new Uint8Array(await (await cache.match(r)).arrayBuffer(), 0, 3)) === 'ID3') await cache.delete(r); };
self.addEventListener('activate', e => e.waitUntil(labeled().catch(() => {}).then(() => caches.keys()).then(keys => Promise.all(keys.filter(k => /^(interpreter|recordings)-/.test(k) && ![VERSION, RECORDINGS].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(/\/(say\.json|[a-z\d]+-\d+\.mp3)$/.test(e.request.url) ? recordings(e) : caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
// The recordings are big, so they arrive after the app itself and stay through its updates.
async function recordings(e) {
  const file = e.request.url.split('/').pop(), cache = await caches.open(RECORDINGS), hit = await cache.match(file);
  if (hit) return hit;
  const fresh = await fetch(file, { cache: 'no-cache' });
  if (fresh.ok) e.waitUntil(cache.put(file, fresh.clone()).then(() => cache.keys()).then(all => Promise.all(all.filter(old => old.url.endsWith('.mp3') && !old.url.endsWith('/' + file) && old.url.replace(/\d+\.mp3$/, '') === e.request.url.replace(/\d+\.mp3$/, '')).map(old => cache.delete(old)))));  // an older take of the same recording goes
  return fresh;
}
