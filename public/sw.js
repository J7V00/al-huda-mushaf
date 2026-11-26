const STATIC_CACHE = 'mushaf-static-v1';
const MUSHAF_PAGES_CACHE = 'mushaf-pages-v1';
const API_DATA_CACHE = 'mushaf-api-v1';

// تثبيت الـ Service Worker وتفعيل التحكم الفوري
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 1. حفظ صور صفحات المصحف (1-604) دائماً في الكاش (Cache First)
  if (url.pathname.startsWith('/api/mushaf-image/')) {
    event.respondWith(
      caches.open(MUSHAF_PAGES_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const networkRes = await fetch(request);
          if (networkRes.ok) {
            cache.put(request, networkRes.clone());
          }
          return networkRes;
        } catch {
          return new Response('Offline page image unavailable', { status: 503 });
        }
      })
    );
    return;
  }

  // 2. حفظ تخطيط الصفحات وبيانات السور والآيات (Cache First مع تحديث خلفي)
  if (
    url.pathname.startsWith('/api/mushaf-page-layout/') ||
    url.hostname.includes('api.alquran.cloud') ||
    url.hostname.includes('api.quran.com')
  ) {
    event.respondWith(
      caches.open(API_DATA_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const networkRes = await fetch(request);
          if (networkRes.ok) {
            cache.put(request, networkRes.clone());
          }
          return networkRes;
        } catch {
          return new Response(JSON.stringify({ error: 'Offline' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      })
    );
    return;
  }

  // 3. حفظ ملفات التطبيق الأساسية (HTML, JS, CSS, Fonts)
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        try {
          const networkRes = await fetch(request);
          if (networkRes.ok) {
            cache.put(request, networkRes.clone());
          }
          return networkRes;
        } catch {
          const cached = await cache.match(request);
          if (cached) return cached;
          if (request.mode === 'navigate') {
            return cache.match('/index.html');
          }
          return new Response('Offline', { status: 503 });
        }
      })
    );
  }
});