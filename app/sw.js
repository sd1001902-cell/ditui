/* 地推工作台 web version: lets the app open when there is no signal (2026-12-06).
   - The page itself: asked from the network first, so a phone with signal always gets the current version; if the network does
     not answer within 3 seconds (or there is none), the copy from the last opening is used.
   - The page's own files (the database library, pictures, icons): from the phone if it has them, refreshed in the background.
   - Never touched: the database and photo storage (another address), anything that is not a plain download, version.json.
   Kept deliberately small. To switch it off for everyone, publish version.json with "sw": 0 — every page then removes it. */
const CACHE = 'dt-shell-v1', ROOT = new URL('./', self.location), SHELL = ROOT.href;
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('dt-shell-')) await caches.delete(k);
  await self.clients.claim();
})()); });
const keep = async (key, res) => { if (res && res.ok && res.type === 'basic'){ try { const c = await caches.open(CACHE); await c.put(key, res.clone()); } catch (e) {} } return res; };
const within = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('slow')), ms); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
const OFFLINE = '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>地推工作台</title>' +
  '<body style="font-family:system-ui,sans-serif;padding:32px 24px;line-height:1.7;color:#1d2b2c"><p>现在没有网络，这台手机上也还没有存过页面。请在有信号的地方打开一次。</p>' +
  '<p>Hiện không có mạng và máy này chưa lưu trang. Hãy mở một lần ở nơi có sóng.</p><p><a href="./">重试 · Thử lại</a></p></body></html>';
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  if (/\/(version\.json|sw\.js)$/.test(url.pathname) || req.headers.has('range')) return;
  if (req.mode === 'navigate'){
    e.respondWith((async () => {
      const net = fetch(SHELL, {cache: 'no-cache'}).then(r => keep(SHELL, r));
      e.waitUntil(net.catch(() => {}));
      try { const r = await within(net, 3000); if (r && r.ok) return r; throw new Error('bad answer'); }
      catch (err) {
        const c = await caches.match(SHELL); if (c) return c;
        try { const r = await net; if (r) return r; } catch (e2) {}
        return new Response(OFFLINE, {status: 503, headers: {'Content-Type': 'text/html; charset=utf-8'}});
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.match(req);
    const net = fetch(req).then(r => keep(req, r)).catch(() => null);
    if (c){ e.waitUntil(net); return c; }
    return (await net) || new Response('', {status: 504});
  })());
});
