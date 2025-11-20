let registration = null

// Service Worker の登録
async function registerSW() {
  if (!('serviceWorker' in navigator)) {
    updateStatus('Service Worker not supported', 'error')
    return
  }

  try {
    registration = await navigator.serviceWorker.register('/examples/step2/sw.js', {
      scope: '/examples/step2/'
    })

    updateStatus('Service Worker registered successfully', 'success')
    log('SW registered with scope: ' + registration.scope)

    // 状態変化を監視
    if (registration.installing) {
      log('Service Worker installing...')
    } else if (registration.waiting) {
      log('Service Worker waiting...')
    } else if (registration.active) {
      log('Service Worker active!')
    }

  } catch (error) {
    updateStatus('Registration failed: ' + error.message, 'error')
    console.error(error)
  }
}

// キャッシュのテスト
async function testCache() {
  log('=== Cache Test Started ===')

  const testUrl = '/examples/step2/style.css'

  // 1回目: ネットワークから取得
  log('First fetch (from network)...')
  const start1 = performance.now()
  await fetch(testUrl)
  const time1 = (performance.now() - start1).toFixed(2)
  log(`Time: ${time1}ms`)

  // 少し待つ
  await new Promise(resolve => setTimeout(resolve, 100))

  // 2回目: キャッシュから取得
  log('Second fetch (from cache)...')
  const start2 = performance.now()
  await fetch(testUrl)
  const time2 = (performance.now() - start2).toFixed(2)
  log(`Time: ${time2}ms`)

  log(`Speed improvement: ${(time1 / time2).toFixed(1)}x faster`)
  log('=== Test Complete ===')
}

// すべてのキャッシュをクリア
async function clearCaches() {
  const cacheNames = await caches.keys()
  await Promise.all(cacheNames.map(name => caches.delete(name)))

  log(`Cleared ${cacheNames.length} caches`)
  updateStatus('All caches cleared', 'success')
}

// キャッシュの内容を表示
async function showCacheContents() {
  log('=== Cache Contents ===')

  const cacheNames = await caches.keys()
  log(`Found ${cacheNames.length} cache(s)`)

  for (const cacheName of cacheNames) {
    log(`\nCache: ${cacheName}`)
    const cache = await caches.open(cacheName)
    const requests = await cache.keys()

    requests.forEach((request, index) => {
      log(`  ${index + 1}. ${request.url}`)
    })
  }

  log('=== End of Cache Contents ===')
}

// 画像を読み込む
function loadImage() {
  const container = document.getElementById('image-container')
  container.innerHTML = '<img src="https://via.placeholder.com/600x300/667eea/ffffff?text=Cached+Image" alt="Demo">'
  log('Image loaded - check Network tab to see cache hit on reload')
}

// ステータス更新
function updateStatus(message, type) {
  const statusDiv = document.getElementById('status')
  statusDiv.textContent = message
  statusDiv.className = `status ${type}`
}

// ログ出力
function log(message) {
  const output = document.getElementById('output')
  const time = new Date().toLocaleTimeString()
  output.innerHTML += `[${time}] ${message}\n`
  output.scrollTop = output.scrollHeight
  console.log(message)
}

// 初期化
window.addEventListener('load', async () => {
  if ('serviceWorker' in navigator) {
    const reg = await navigator.serviceWorker.getRegistration('/examples/step2/')
    if (reg) {
      registration = reg
      updateStatus('Service Worker is active', 'success')
    } else {
      updateStatus('Service Worker not registered - click Register button', 'info')
    }
  }
})
