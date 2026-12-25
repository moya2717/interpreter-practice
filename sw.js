// Keeps the app working with no signal. Raise VERSION with every change so phones pick it up.
const VERSION = 'interpreter-v28', RECORDINGS = 'recordings-1'; // raise RECORDINGS only when say.json changes
const FILES = ['./', 'index.html', 'app.css', 'plan.js', 'speeches.js', 'contact.js', 'witness.js', 'rallies.js', 'matches.js', 'exchanges.js', 'papers.js', 'court.js', 'words.js', 'stats.js', 'store.js', 'sound.js', 'english.js', 'misheard.js', 'listen.js', 'match.js', 'faces.js', 'help.js', 'lawyer.js', 'scene.js', 'hidden.js', 'cases.js', 'objection.js', 'rally.js', 'steal.js', 'docket.js', 'delivery.js', 'sight.js', 'sim.js', 'hearing.js', 'games.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => /^(interpreter|recordings)-/.test(k) && ![VERSION, RECORDINGS].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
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
