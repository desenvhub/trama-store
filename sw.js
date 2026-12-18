/* Trama Store — uso sem internet.
   Coloque este arquivo na MESMA pasta do index.html. */
const VERSAO = 'trama-v1';
const FIXOS = 'trama-fixos-' + VERSAO;     // página
const EXTERNOS = 'trama-externos-' + VERSAO; // bibliotecas, fontes e fotos

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('trama-') && k !== FIXOS && k !== EXTERNOS) await caches.delete(k);
    await self.clients.claim();
  })());
});

const EXTERNOS_OK = /(^|\.)(cdnjs\.cloudflare\.com|gstatic\.com|googleapis\.com|res\.cloudinary\.com|cdn\.jsdelivr\.net)$/;

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;

  // Página: tenta a internet (até 4s); sem resposta, usa a cópia guardada.
  if (req.mode === 'navigate' || (url.origin === location.origin && /\.(html)?$/.test(url.pathname))) {
    e.respondWith((async () => {
      const cache = await caches.open(FIXOS);
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
        const r = await fetch(req, { signal: ctl.signal }); clearTimeout(t);
        if (r && r.ok) cache.put(req, r.clone());
        return r;
      } catch (_) {
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match(location.pathname.replace(/[^/]*$/, ''), { ignoreSearch: true })) || Response.error();
      }
    })());
    return;
  }

  // Bibliotecas, fontes e fotos: usa a guardada e atualiza em segundo plano.
  if (EXTERNOS_OK.test(url.hostname)) {
    e.respondWith((async () => {
      const cache = await caches.open(EXTERNOS);
      const guardada = await cache.match(req);
      const rede = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) cache.put(req, r.clone()); return r; }).catch(() => null);
      return guardada || (await rede) || Response.error();
    })());
  }
});
