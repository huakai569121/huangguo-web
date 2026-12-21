// 黄果解析站 Service Worker
// 只缓存静态资源（HTML/CSS/JS/播放器库），不缓存 API/封面/播放地址（这些带时效签名）。
const CACHE = 'huangguo-static-v20261221e';
const SCOPE = self.registration.scope;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll([
      SCOPE + 'index.html',
      SCOPE + 'app.js?v=20261221e',
      SCOPE + 'style.css?v=20261221e'
    ])).then(() => self.skipWaiting()).catch(() => {})
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);

  // 静态资源：同源 HTML/CSS/JS，cache-first
  const isStatic = u.origin === location.origin && /\.(html|css|js)$/i.test(u.pathname);
  // 播放器库：hls.js 跨域，stale-while-revalidate
  const isPlayer = /\/hls\.js$/i.test(u.pathname);

  if (isStatic) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(SCOPE + 'index.html')))
    );
    return;
  }

  if (isPlayer) {
    e.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }
  // 其余（API/封面/m3u8/分片）全部直连，绕过 SW
});
