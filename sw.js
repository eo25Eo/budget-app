// 오프라인에서도 열리도록 앱 파일을 저장해 둡니다.
// 앱 파일을 고친 뒤에는 VERSION 숫자를 올려주세요.
const VERSION = 'budget-app-v11';
const ASSETS = ['./', './index.html', './style.css', './app.js', './manifest.webmanifest', './ssul-icon-192.png', './ssul-icon-512.png', './ssul-icon-maskable-512.png', './ssul-apple-touch-icon.png', './fonts/splash-regular.woff2', './fonts/splash-bold.woff2', './fonts/splash-black.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 인터넷이 되면 새 파일을 받고, 안 되면 저장해 둔 파일로 엽니다.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
  );
});
