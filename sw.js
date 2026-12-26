// Keeps the app working with no signal. Raise VERSION with every change so phones pick it up.
const VERSION = 'interpreter-v66', RECORDINGS = 'recordings-3'; // raise RECORDINGS only when say.json changes
const FILES = ['./', 'index.html', 'app.css', 'scenery.css', 'plan.js', 'speeches.js', 'contact.js', 'sequels.js', 'witness.js', 'rallies.js', 'matches.js', 'exchanges.js', 'papers.js', 'sheets.js', 'exams.js', 'court.js', 'spanish.js', 'words.js', 'stats.js', 'store.js', 'sound.js', 'english.js', 'synonyms.js', 'misheard.js', 'listen.js', 'meter.js', 'match.js', 'exact.js', 'closer.js', 'likely.js', 'live.js', 'faces.js', 'help.js', 'feedback.js', 'facts.js', 'lawyer.js', 'replies.js', 'reply.js', 'memory.js', 'scene.js', 'hidden.js', 'tricks.js', 'missed.js', 'tries.js', 'cases.js', 'objection.js', 'rally.js', 'pick.js', 'ladder.js', 'steal.js', 'docket.js', 'notes.js', 'delivery.js', 'follow.js', 'sight.js', 'takes.js', 'mini.js', 'sim.js', 'shadow.js', 'levels.js', 'exam.js', 'report.js', 'hearing.js', 'scenery.js', 'pulse.js', 'games.js', 'course.js', 'records.js', 'backup.js', 'app.js', 'manifest.webmanifest', 'gym-180.png', 'gym-512.png'];
const STAMP = '?' + VERSION.split('v')[1], number = key => +key.split('v')[1]; // the page asks for its code by version, as in app.js?54, so no phone can hand it an older copy
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(/\.(js|css)$/.test(f) ? f + STAMP : f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// A page can be halfway open when a new version arrives, so the version before it stays, and that page gets the rest of its own files.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => {
  const older = keys.filter(k => k.startsWith('interpreter-')).sort((a, b) => number(a) - number(b)).slice(0, -2);
  return Promise.all([...older, ...keys.filter(k => k.startsWith('recordings-') && k !== RECORDINGS)].map(k => caches.delete(k)));
}).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(/\/(say\.json|[a-z\d]+-\d+\.mp3)$/.test(e.request.url) ? recordings(e) : appFile(e.request));
});
async function appFile(request) { // this version's own file first, and for an older page its own
  const mine = await caches.open(VERSION); return await mine.match(request, { ignoreSearch: request.mode === 'navigate' }) || await caches.match(request) || fetch(request);
}
// The recordings are big, so they arrive after the app itself and stay through its updates.
async function recordings(e) {
  const file = e.request.url.split('/').pop(), cache = await caches.open(RECORDINGS), hit = await cache.match(file);
  if (hit) return hit;
  const fresh = await fetch(file, { cache: 'no-cache' });
  if (fresh.ok) e.waitUntil(cache.put(file, fresh.clone()).then(() => cache.keys()).then(all => Promise.all(all.filter(old => old.url.endsWith('.mp3') && !old.url.endsWith('/' + file) && old.url.replace(/\d+\.mp3$/, '') === e.request.url.replace(/\d+\.mp3$/, '')).map(old => cache.delete(old)))));  // an older take of the same recording goes
  return fresh;
}
