// Сначала сеть (чтобы обновления приходили сами), без интернета — сохранённая копия.
const C = 'cadenza-27';
const F = ['./', 'css/app.css', 'fonts/NotoMusic.ttf', 'fonts/GolosText.ttf', 'manifest.webmanifest', 'icons/cadenza-180.png', 'icons/cadenza-192.png', 'pwa.js',
  ...['theory', 'solver', 'render', 'audio', 'editor', 'piano', 'lessons', 'app', 'net', 'dictation', 'dictui'].map(n => `js/${n}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('cadenza-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  const key = r.mode === 'navigate' ? './' : r;
  const saved = () => caches.match(key, { ignoreSearch: true });
  const net = fetch(r.url, { cache: 'no-cache' }).then(x => { if (x.ok) { const y = x.clone(); e.waitUntil(caches.open(C).then(c => c.put(key, y))); } return x; });
  const slow = new Promise(res => setTimeout(res, 3000)).then(saved).then(x => x || net);
  e.respondWith(Promise.race([net, slow]).catch(() => saved().then(x => x || Response.error())));
});
