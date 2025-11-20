const CACHE_VERSION = 'v1'
const CACHE_NAME = `step2-cache-${CACHE_VERSION}`

// キャッシュする静的リソース
const STATIC_ASSETS = [
  '/examples/step2/',
  '/examples/step2/index.html',
  '/examples/step2/style.css',
  '/examples/step2/app.js'
]

// インストール時: 静的リソースをキャッシュ
self.addEventListener('install', event => {
  console.log('[SW] Installing...')

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[SW] Caching static assets')
        return cache.addAll(STATIC_ASSETS)
      })
      .then(() => {
        console.log('[SW] Install complete')
        // 新しいSWをすぐにアクティブにする
        return self.skipWaiting()
      })
  )
})

// アクティベーション時: 古いキャッシュを削除
self.addEventListener('activate', event => {
  console.log('[SW] Activating...')

  event.waitUntil(
    caches.keys()
      .then(cacheNames => {
        return Promise.all(
          cacheNames
            .filter(cacheName => {
              // 現在のキャッシュ以外を削除
              return cacheName.startsWith('step2-cache-') &&
                     cacheName !== CACHE_NAME
            })
            .map(cacheName => {
              console.log('[SW] Deleting old cache:', cacheName)
              return caches.delete(cacheName)
            })
        )
      })
      .then(() => {
        console.log('[SW] Activation complete')
        // すぐに全クライアントを制御
        return self.clients.claim()
      })
  )
})

// フェッチ時: Cache First 戦略
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        if (cachedResponse) {
          console.log('[SW] Cache hit:', event.request.url)
          return cachedResponse
        }

        console.log('[SW] Cache miss, fetching:', event.request.url)

        return fetch(event.request)
          .then(response => {
            // レスポンスが有効かチェック
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response
            }

            // レスポンスをクローンしてキャッシュに保存
            const responseToCache = response.clone()

            caches.open(CACHE_NAME)
              .then(cache => {
                console.log('[SW] Caching new resource:', event.request.url)
                cache.put(event.request, responseToCache)
              })

            return response
          })
          .catch(error => {
            console.error('[SW] Fetch failed:', error)
            throw error
          })
      })
  )
})
