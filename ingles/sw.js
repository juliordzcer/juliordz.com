const V = 'ingles-v2', AUDIO = 'ingles-audio';
const CORE = ['./', 'index.html', 'app.js', 'extra.js', 'ai.js', 'learn.js', 'sync.js', 'content.json', 'lessons.json',
  'vendor/firebase-app-compat.js', 'vendor/firebase-auth-compat.js', 'vendor/firebase-firestore-compat.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k !== V && k !== AUDIO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/audio/')) {
    e.respondWith(caches.open(AUDIO).then(async c => {
      const hit = await c.match(u.href);
      if (hit) return hit;
      const r = await fetch(u.href);
      if (r.status === 200) c.put(u.href, r.clone());
      return r;
    }));
    return;
  }
  e.respondWith(fetch(e.request).then(r => {
    if (r.status === 200) { const cl = r.clone(); caches.open(V).then(c => c.put(e.request, cl)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
