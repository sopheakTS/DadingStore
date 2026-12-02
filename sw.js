const STATIC_CACHE = 'dading-static-v1';
const IMAGE_CACHE = 'dading-images-v1';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return Promise.allSettled(
        CORE_ASSETS.map((url) => cache.add(url).catch(() => {}))
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k !== IMAGE_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // មិនចាប់ Cache API របស់ Google Apps Script ទេ (ទុកឱ្យ index.html រក្សាទុកក្នុង localStorage វិញ)
  if (url.hostname.includes('script.google.com') || url.hostname.includes('script.googleusercontent.com')) {
    return;
  }

  // សម្រាប់រូបភាព៖ ប្រើ Cache មុន (Cache First) បើគ្មានទើបទាញពីអ៊ីនធឺណិតហើយរក្សាទុក
  if (req.destination === 'image' || url.hostname.includes('ibb.co') || url.hostname.includes('placehold.co')) {
    event.respondWith(
      caches.open(IMAGE_CACHE).then(async (cache) => {
        const cached = await cache.match(req, { ignoreSearch: false });
        if (cached) return cached;

        try {
          const networkResp = await fetch(req);
          if (networkResp && (networkResp.ok || networkResp.type === 'opaque')) {
            cache.put(req, networkResp.clone());
          }
          return networkResp;
        } catch (err) {
          return cached || new Response('', { status: 404 });
        }
      })
    );
    return;
  }

  // សម្រាប់ទំព័រ HTML៖ ប្រើអ៊ីនធឺណិតមុន បើគ្មានសេវាទើបយកពី Cache
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((resp) => {
          const clone = resp.clone();
          caches.open(STATIC_CACHE).then((c) => c.put('./index.html', clone));
          return resp;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // សម្រាប់ Font និង Script ផ្សេងៗ៖ ប្រើ Cache មុន
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((resp) => {
        if (resp && (resp.ok || resp.type === 'opaque')) {
          const clone = resp.clone();
          caches.open(STATIC_CACHE).then((c) => c.put(req, clone));
        }
        return resp;
      });
    })
  );
});
