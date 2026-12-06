// KSP 音声文字起こし service worker
// 画面のファイルを端末に保存しておき、電波が弱いときでも開けるようにする。
// 内容を変えたら VERSION を上げると、古い保存分が入れ替わる。
const VERSION = 'v2';
const CACHE = 'ksp-transcriber-' + VERSION;
const APP_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('ksp-transcriber-') && k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // フォントなど外部のものはそのまま

  // ページ本体：まずネットから最新を取る。電波がない・弱い（3秒で返ってこない）ときは保存分を使う
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cached = await caches.match('./index.html');
      const net = fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
        }
        return res;
      });
      if (!cached) return net;
      const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), 3000));
      return Promise.race([net.catch(() => cached), timeout]);
    })());
    return;
  }

  // それ以外（アイコンなど）：保存分があればそれを使う
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
