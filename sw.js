const prefix = 'mila-shell-' + self.registration.scope
const version = prefix + '1798702086832'
const files = [
  './',
  'index.html',
  'app.js',
  'style.css',
  'worker.js',
  'manifest.webmanifest',
  '192.png',
  '512.png',
  'vendor/transformers.min.js',
  'vendor/ort-wasm-simd-threaded.jsep.mjs',
  'vendor/ort-wasm-simd-threaded.jsep.wasm',
]
self.oninstall = (event) =>
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(
          files.map(
            (path) =>
              new Request(new URL(path, self.location), { cache: 'reload' }),
          ),
        ),
      ),
  )
self.onactivate = (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== version)
          await caches.delete(name)
      }
      await self.clients.claim()
    })(),
  )
self.onfetch = (event) => {
  if (
    event.request.method === 'GET' &&
    event.request.url.startsWith(self.registration.scope)
  ) {
    event.respondWith(
      caches
        .open(version)
        .then(
          async (cache) =>
            (await cache.match(event.request, { ignoreSearch: true })) ||
            fetch(event.request),
        ),
    )
  }
}
