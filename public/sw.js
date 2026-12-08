// Service worker do app (loja e painel).
// - Páginas: tenta a internet primeiro; sem conexão, abre a última versão salva.
// - Arquivos do site (/assets, ícones, fontes): usa o que está salvo e atualiza em segundo plano.
// - Firebase (login, pedidos, fotos) nunca passa por aqui: sempre direto da internet.
const VERSION = 'v3';
const SHELL = `shell-${VERSION}`;
const RUNTIME = `runtime-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/', '/offline.html'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, RUNTIME].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const STATIC_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  // Navegação (abrir uma página do site)
  if (request.mode === 'navigate' && sameOrigin) {
    event.respondWith(
      // cache: 'no-cache' = sempre confere com o servidor se há versão nova do site.
      fetch(request, { cache: 'no-cache' })
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put('/', copy));
          return res;
        })
        .catch(async () => (await caches.match('/')) || caches.match('/offline.html')),
    );
    return;
  }

  // Arquivos estáticos do próprio site e fontes
  const isStatic =
    (sameOrigin && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/favicon'))) ||
    STATIC_HOSTS.includes(url.hostname);
  if (!isStatic) return;

  event.respondWith(
    caches.open(RUNTIME).then(async (cache) => {
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((res) => {
          if (res.ok || res.type === 'opaque') cache.put(request, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
