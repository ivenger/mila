const prefix = 'mila-shell-' + self.registration.scope
const version = prefix + '1798702213056'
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
// Intercept the system share navigation locally, including when offline.
// Give each launch its own temporary entry so simultaneous shares cannot collide.
async function receiveAudio(request) {
  const destination = new URL(self.registration.scope)
  try {
    const files = (await request.formData()).getAll('audio')
    const file = files[0]
    if (files.length !== 1 || !file?.size)
      throw new Error('Expected one recording')
    const id = crypto.randomUUID()
    const inbox = await caches.open('mila-inbox-' + self.registration.scope)
    // Discard abandoned handoffs the next time a file arrives.
    for (const key of await inbox.keys()) {
      const timestamp = Number(new URL(key.url).searchParams.get('time'))
      if (timestamp < Date.now() - 3600000) await inbox.delete(key)
    }
    const key = new URL('./incoming/' + id, destination)
    key.searchParams.set('time', Date.now())
    await inbox.put(
      key,
      new Response(file, {
        headers: { 'X-Filename': encodeURIComponent(file.name) },
      }),
    )
    destination.searchParams.set('share', id)
  } catch {
    destination.searchParams.set('share', 'error')
  }
  return Response.redirect(destination, 303)
}

self.onfetch = (event) => {
  if (
    event.request.method === 'POST' &&
    event.request.url === new URL('./receive', self.registration.scope).href
  ) {
    event.respondWith(receiveAudio(event.request))
    return
  }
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
