# Step 2: キャッシング戦略（Cache First）

## 📋 このステップで学ぶこと

- Cache Storage APIの使い方
- Cache First戦略の実装
- 静的リソースのキャッシング
- キャッシュのバージョン管理

## 🎯 メリット

### 1. 高速なページ読み込み
- ネットワークアクセスを回避し、キャッシュから即座にレスポンス
- 初回訪問後の表示速度が大幅に向上
- ユーザー体験の改善

### 2. ネットワーク帯域の節約
- 同じリソースを繰り返しダウンロードしない
- データ通信量の削減
- サーバー負荷の軽減

### 3. オフライン対応の基盤
- ネットワークがなくてもキャッシュから提供可能
- 部分的なオフライン機能の実現

### 4. 信頼性の向上
- ネットワークエラー時のフォールバック
- 不安定な接続環境でも安定動作

## ⚠️ デメリット

### 1. 古いコンテンツの表示
- キャッシュが更新されないと古い情報を表示
- リアルタイム性が求められるコンテンツには不向き
- ユーザーが最新情報を見られない可能性

### 2. ストレージ容量の消費
- デバイスのストレージを使用
- 大量のリソースをキャッシュすると容量圧迫
- ブラウザのクォータ制限

### 3. キャッシュ管理の複雑さ
- バージョン管理が必要
- 適切なキャッシュ削除戦略が必要
- デバッグが難しい場合がある

### 4. 初回訪問時のオーバーヘッド
- インストール時に複数のリソースをダウンロード
- 初回の表示が遅くなる可能性

## 🔧 技術的原理

### Cache Storage API

Cache Storage APIは、Service Worker専用の永続的なストレージです。

#### 基本構造
```javascript
// キャッシュを開く（なければ作成）
caches.open('cache-name')

// キャッシュにリソースを追加
cache.add('/path/to/resource')
cache.addAll(['/file1.js', '/file2.css'])

// キャッシュから取得
cache.match(request)

// キャッシュに直接保存
cache.put(request, response)

// キャッシュから削除
cache.delete(request)

// キャッシュを削除
caches.delete('cache-name')
```

### Cache First戦略の動作フロー

```
1. リクエスト発生
   ↓
2. キャッシュを確認
   ↓
   ├─ キャッシュにある → キャッシュから返す（高速）
   │
   └─ キャッシュにない
      ↓
      3. ネットワークからフェッチ
      ↓
      4. レスポンスをキャッシュに保存
      ↓
      5. レスポンスを返す
```

### 実装パターン

#### パターン1: 基本的なCache First
```javascript
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        // キャッシュがあればそれを返す
        if (cachedResponse) {
          return cachedResponse
        }
        // なければネットワークから取得
        return fetch(event.request)
      })
  )
})
```

#### パターン2: キャッシュとネットワークの両方を試す
```javascript
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        if (cachedResponse) {
          return cachedResponse
        }

        return fetch(event.request).then(response => {
          // レスポンスをクローンしてキャッシュに保存
          const responseToCache = response.clone()

          caches.open('dynamic-cache').then(cache => {
            cache.put(event.request, responseToCache)
          })

          return response
        })
      })
  )
})
```

### レスポンスのクローンが必要な理由

Responseオブジェクトは**Stream**なので、一度読み取ると消費されます。

```javascript
const response = await fetch('/api/data')

// response.bodyは一度しか読めない
await cache.put(request, response) // response.bodyを消費
return response // すでに消費済み → エラー！

// 正解: クローンを作成
const responseToCache = response.clone()
await cache.put(request, responseToCache)
return response // オリジナルを返す
```

### キャッシュのバージョン管理

```javascript
const CACHE_VERSION = 'v1'
const CACHE_NAME = `my-app-${CACHE_VERSION}`

// インストール時に新しいキャッシュを作成
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(STATIC_ASSETS)
    })
  )
})

// アクティベーション時に古いキャッシュを削除
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames
          .filter(cacheName => cacheName !== CACHE_NAME)
          .map(cacheName => caches.delete(cacheName))
      )
    })
  )
})
```

### キャッシュの種類

#### 1. Static Cache（静的キャッシュ）
インストール時にキャッシュする、変更頻度の低いリソース

**対象:**
- HTML、CSS、JavaScript
- 画像、フォント
- アプリケーションシェル

#### 2. Dynamic Cache（動的キャッシュ）
実行時に必要に応じてキャッシュするリソース

**対象:**
- APIレスポンス
- ユーザーがアクセスしたページ
- 外部リソース

### Request/Response オブジェクト

Cache APIはRequest/Responseのペアを保存します。

```javascript
// Request
const request = new Request('/api/data', {
  method: 'GET',
  headers: new Headers({
    'Content-Type': 'application/json'
  })
})

// Response
const response = new Response(JSON.stringify({data: 'value'}), {
  status: 200,
  headers: new Headers({
    'Content-Type': 'application/json'
  })
})

// キャッシュに保存
cache.put(request, response)
```

## 💡 ユースケース

### 1. 静的Webサイト
ブログ、ドキュメントサイトなど、コンテンツの更新頻度が低いサイト

**適用理由:**
- 高速な表示が可能
- オフライン閲覧が便利

### 2. アプリケーションシェル
SPAのHTML/CSS/JSフレームワーク部分

**適用理由:**
- アプリの骨組みは変更されにくい
- 毎回ダウンロードする必要がない

### 3. 画像・フォントなどのアセット
変更されない静的リソース

**適用理由:**
- ファイルサイズが大きい
- キャッシュ効果が高い

### 4. オフライン優先アプリ
ローカルデータを優先するアプリケーション

**適用理由:**
- ネットワーク速度に依存しない
- 確実に高速表示

## 📝 実装例

### 静的リソースをキャッシュする完全な例

#### index.html
```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Step 2: キャッシング戦略</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="container">
    <h1>Step 2: Cache First 戦略</h1>

    <div id="status" class="status info">準備中...</div>

    <div class="controls">
      <h2>操作</h2>
      <button onclick="registerSW()">Service Worker 登録</button>
      <button onclick="testCache()">キャッシュテスト</button>
      <button onclick="clearCaches()">キャッシュクリア</button>
      <button onclick="showCacheContents()">キャッシュ内容表示</button>
    </div>

    <div id="output"></div>

    <div class="info-box">
      <h3>Cache First 戦略の動作</h3>
      <ol>
        <li>最初にキャッシュを確認</li>
        <li>キャッシュにあればそれを返す（高速）</li>
        <li>なければネットワークから取得してキャッシュ</li>
      </ol>
    </div>

    <div class="demo-section">
      <h3>画像のキャッシュデモ</h3>
      <button onclick="loadImage()">画像を読み込む</button>
      <div id="image-container"></div>
      <p>開発者ツールのNetworkタブで、2回目以降はキャッシュから読み込まれることを確認できます。</p>
    </div>
  </div>

  <script src="app.js"></script>
</body>
</html>
```

#### style.css
```css
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  min-height: 100vh;
  padding: 20px;
}

.container {
  max-width: 900px;
  margin: 0 auto;
  background: white;
  border-radius: 12px;
  padding: 40px;
  box-shadow: 0 20px 60px rgba(0,0,0,0.3);
}

h1 {
  color: #333;
  margin-bottom: 20px;
  font-size: 28px;
}

h2 {
  color: #555;
  margin: 20px 0 10px;
  font-size: 20px;
}

h3 {
  color: #666;
  margin: 15px 0 10px;
  font-size: 18px;
}

.status {
  padding: 15px;
  border-radius: 6px;
  margin: 20px 0;
  font-weight: 500;
}

.status.success {
  background: #d4edda;
  color: #155724;
  border-left: 4px solid #28a745;
}

.status.error {
  background: #f8d7da;
  color: #721c24;
  border-left: 4px solid #dc3545;
}

.status.info {
  background: #d1ecf1;
  color: #0c5460;
  border-left: 4px solid #17a2b8;
}

.controls {
  margin: 30px 0;
}

button {
  background: #667eea;
  color: white;
  border: none;
  padding: 12px 24px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  margin: 5px;
  transition: all 0.3s ease;
}

button:hover {
  background: #5568d3;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

button:active {
  transform: translateY(0);
}

#output {
  background: #f8f9fa;
  border: 1px solid #dee2e6;
  border-radius: 6px;
  padding: 20px;
  margin: 20px 0;
  font-family: 'Courier New', monospace;
  font-size: 13px;
  max-height: 300px;
  overflow-y: auto;
}

.info-box {
  background: #fff3cd;
  border-left: 4px solid #ffc107;
  padding: 20px;
  margin: 20px 0;
  border-radius: 6px;
}

.info-box ol {
  margin-left: 20px;
  margin-top: 10px;
}

.info-box li {
  margin: 8px 0;
  color: #856404;
}

.demo-section {
  background: #e7f3ff;
  padding: 20px;
  border-radius: 6px;
  margin-top: 30px;
}

#image-container {
  margin-top: 15px;
  min-height: 100px;
}

#image-container img {
  max-width: 100%;
  border-radius: 6px;
  box-shadow: 0 4px 8px rgba(0,0,0,0.1);
}
```

#### app.js
```javascript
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
```

#### sw.js
```javascript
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
```

## 🧪 動作確認手順

### 1. セットアップ
```bash
cd examples/step2
python -m http.server 8000
```

### 2. 動作テスト

#### ✅ キャッシュの動作確認
1. `http://localhost:8000/examples/step2/` にアクセス
2. 「Service Worker 登録」をクリック
3. 「キャッシュテスト」をクリック
4. 2回目の方が速いことを確認

#### ✅ 開発者ツールで確認
1. F12 → Application → Cache Storage
2. `step2-cache-v1` を確認
3. キャッシュされているファイルのリストを確認

#### ✅ ネットワークタブで確認
1. F12 → Network タブ
2. ページをリロード
3. Sizeカラムが「(Service Worker)」になっていることを確認

#### ✅ オフライン動作確認
1. 開発者ツール → Application → Service Workers
2. 「Offline」にチェック
3. ページをリロード
4. キャッシュから表示されることを確認

### 3. キャッシュ更新のテスト

1. `sw.js` の `CACHE_VERSION` を `v2` に変更
2. ページをリロード
3. 新しいService Workerが「waiting」状態になることを確認
4. すべてのタブを閉じて再度開く
5. 新しいバージョンがアクティブになることを確認
6. Application → Cache Storage で古いキャッシュが削除されていることを確認

## 📚 次のステップ

Cache First戦略を学びました。これは最も基本的なキャッシング戦略です。

次のステップ: [Step 3: ネットワーク戦略とフォールバック](03-network-strategies.md)

次は、より高度なキャッシング戦略（Network First、Stale While Revalidateなど）を学びます。
