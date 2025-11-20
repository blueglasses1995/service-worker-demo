# Step 3: ネットワーク戦略とフォールバック

## 📋 このステップで学ぶこと

- Network First戦略
- Stale While Revalidate戦略
- Network Only / Cache Only戦略
- フォールバックページの実装
- 戦略の使い分け

## 🎯 メリット

### 1. 柔軟なキャッシュ制御
- コンテンツの種類に応じて最適な戦略を選択
- 鮮度と速度のバランスを調整可能
- リソースごとに異なる動作を定義

### 2. 最新データの取得
- Network First で常に最新データを優先
- Stale While Revalidate でバックグラウンド更新
- APIレスポンスなどの動的コンテンツに最適

### 3. 優れたユーザー体験
- オフライン時の適切なフォールバック
- エラー時の分かりやすいメッセージ
- ネットワーク状態に応じた適応的な動作

### 4. パフォーマンス最適化
- 静的リソースは高速キャッシュから
- 動的データは最新版を取得
- ハイブリッドアプローチで両立

## ⚠️ デメリット

### 1. 複雑な実装
- 戦略ごとの実装とテストが必要
- デバッグが複雑になる可能性
- エッジケースの考慮が必要

### 2. Network First のレイテンシ
- 常にネットワークを試すため遅延が発生
- タイムアウト設定が重要
- オフライン時の待機時間

### 3. ストレージ管理の複雑化
- 複数のキャッシュ戦略で容量が増加
- キャッシュの有効期限管理
- 古いデータの削除ロジック

### 4. 一貫性の課題
- Stale While Revalidate では古いデータを返す可能性
- キャッシュとサーバーの同期タイミング
- ユーザーが混乱する可能性

## 🔧 技術的原理

### 1. Network First 戦略

まずネットワークから取得を試み、失敗したらキャッシュから返します。

```
リクエスト
  ↓
ネットワークへアクセス
  ↓
  ├─ 成功 → レスポンスを返す（キャッシュも更新）
  │
  └─ 失敗（タイムアウト/エラー）
     ↓
     キャッシュを確認
     ↓
     ├─ キャッシュあり → キャッシュを返す
     └─ キャッシュなし → エラー
```

**実装例:**
```javascript
async function networkFirst(request, cacheName, timeout = 3000) {
  try {
    // タイムアウト付きフェッチ
    const networkResponse = await Promise.race([
      fetch(request),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), timeout)
      )
    ])

    // 成功したらキャッシュに保存
    const cache = await caches.open(cacheName)
    cache.put(request, networkResponse.clone())

    return networkResponse
  } catch (error) {
    // ネットワーク失敗時はキャッシュから
    const cachedResponse = await caches.match(request)
    if (cachedResponse) {
      return cachedResponse
    }
    throw error
  }
}
```

### 2. Stale While Revalidate 戦略

キャッシュから即座に返しつつ、バックグラウンドでネットワークから更新します。

```
リクエスト
  ↓
  ├─ キャッシュから即座にレスポンス（古い可能性あり）
  │
  └─ バックグラウンドでネットワークから取得
     ↓
     キャッシュを更新（次回のために）
```

**実装例:**
```javascript
async function staleWhileRevalidate(request, cacheName) {
  const cachedResponse = await caches.match(request)

  const fetchPromise = fetch(request).then(networkResponse => {
    const cache = caches.open(cacheName)
    cache.then(c => c.put(request, networkResponse.clone()))
    return networkResponse
  })

  // キャッシュがあればそれを返し、なければネットワークを待つ
  return cachedResponse || fetchPromise
}
```

### 3. Cache Only 戦略

キャッシュのみから返します（完全オフライン）。

```javascript
self.addEventListener('fetch', event => {
  event.respondWith(caches.match(event.request))
})
```

### 4. Network Only 戦略

常にネットワークから取得します（キャッシュ不使用）。

```javascript
self.addEventListener('fetch', event => {
  event.respondWith(fetch(event.request))
})
```

### 戦略の使い分け

| リソースタイプ | 推奨戦略 | 理由 |
|-------------|---------|------|
| HTML | Network First | 最新のコンテンツが重要 |
| CSS/JS | Cache First | 変更頻度が低い |
| 画像/フォント | Cache First | サイズが大きく変更されない |
| API（ニュース等） | Network First | 鮮度が重要 |
| API（プロフィール等） | Stale While Revalidate | 速度と鮮度の両立 |
| 分析ビーコン | Network Only | キャッシュ不要 |

### タイムアウトの実装

Network Firstでは適切なタイムアウトが重要です。

```javascript
function fetchWithTimeout(request, timeout = 3000) {
  return Promise.race([
    fetch(request),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Network timeout')), timeout)
    )
  ])
}
```

## 💡 ユースケース

### 1. ニュースアプリ
- **記事一覧**: Network First（最新ニュースを表示）
- **記事本文**: Stale While Revalidate（即座に表示、裏で更新）
- **画像**: Cache First（帯域節約）

### 2. SNSアプリ
- **タイムライン**: Network First（最新投稿）
- **プロフィール**: Stale While Revalidate（高速表示）
- **アバター画像**: Cache First（変更されにくい）

### 3. ECサイト
- **商品一覧**: Network First（在庫状況が重要）
- **商品画像**: Cache First（大きなサイズ）
- **カート**: Network Only（常に同期）

### 4. ドキュメントサイト
- **ドキュメント**: Stale While Revalidate（速度優先）
- **検索結果**: Network First（正確性重視）
- **静的アセット**: Cache First（変更なし）

## 📝 実装例

### 複数戦略を組み合わせた実装

#### sw.js
```javascript
const CACHE_VERSION = 'v1'
const STATIC_CACHE = `static-${CACHE_VERSION}`
const DYNAMIC_CACHE = `dynamic-${CACHE_VERSION}`
const FALLBACK_CACHE = `fallback-${CACHE_VERSION}`

const STATIC_ASSETS = [
  '/examples/step3/',
  '/examples/step3/index.html',
  '/examples/step3/style.css',
  '/examples/step3/app.js'
]

const FALLBACK_PAGE = '/examples/step3/offline.html'

// インストール時
self.addEventListener('install', event => {
  event.waitUntil(
    Promise.all([
      // 静的アセットをキャッシュ
      caches.open(STATIC_CACHE).then(cache =>
        cache.addAll(STATIC_ASSETS)
      ),
      // フォールバックページをキャッシュ
      caches.open(FALLBACK_CACHE).then(cache =>
        cache.add(FALLBACK_PAGE)
      )
    ]).then(() => self.skipWaiting())
  )
})

// アクティベーション時
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames
          .filter(cacheName => {
            return cacheName.startsWith('static-') ||
                   cacheName.startsWith('dynamic-') ||
                   cacheName.startsWith('fallback-')
          })
          .filter(cacheName => {
            return cacheName !== STATIC_CACHE &&
                   cacheName !== DYNAMIC_CACHE &&
                   cacheName !== FALLBACK_CACHE
          })
          .map(cacheName => caches.delete(cacheName))
      )
    }).then(() => self.clients.claim())
  )
})

// フェッチイベント: 戦略を使い分け
self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)

  // 静的アセット: Cache First
  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE))
  }
  // API: Network First
  else if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirst(request, DYNAMIC_CACHE))
  }
  // HTML: Stale While Revalidate
  else if (request.headers.get('Accept').includes('text/html')) {
    event.respondWith(staleWhileRevalidate(request, DYNAMIC_CACHE))
  }
  // その他: Network First
  else {
    event.respondWith(networkFirst(request, DYNAMIC_CACHE))
  }
})

// Cache First 戦略
async function cacheFirst(request, cacheName) {
  const cachedResponse = await caches.match(request)
  if (cachedResponse) {
    return cachedResponse
  }

  try {
    const networkResponse = await fetch(request)
    const cache = await caches.open(cacheName)
    cache.put(request, networkResponse.clone())
    return networkResponse
  } catch (error) {
    return getFallbackResponse(request)
  }
}

// Network First 戦略
async function networkFirst(request, cacheName, timeout = 3000) {
  try {
    const networkResponse = await fetchWithTimeout(request, timeout)

    // 成功したらキャッシュに保存
    const cache = await caches.open(cacheName)
    cache.put(request, networkResponse.clone())

    return networkResponse
  } catch (error) {
    console.log('[SW] Network first failed, trying cache:', error)

    // キャッシュから取得
    const cachedResponse = await caches.match(request)
    if (cachedResponse) {
      return cachedResponse
    }

    // フォールバック
    return getFallbackResponse(request)
  }
}

// Stale While Revalidate 戦略
async function staleWhileRevalidate(request, cacheName) {
  const cachedResponse = await caches.match(request)

  // バックグラウンドで更新
  const fetchPromise = fetch(request).then(networkResponse => {
    caches.open(cacheName).then(cache => {
      cache.put(request, networkResponse.clone())
    })
    return networkResponse
  }).catch(error => {
    console.log('[SW] Background revalidation failed:', error)
  })

  // キャッシュがあればそれを返す
  if (cachedResponse) {
    return cachedResponse
  }

  // キャッシュがなければネットワークを待つ
  try {
    return await fetchPromise
  } catch (error) {
    return getFallbackResponse(request)
  }
}

// タイムアウト付きフェッチ
function fetchWithTimeout(request, timeout) {
  return Promise.race([
    fetch(request),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Network timeout')), timeout)
    )
  ])
}

// 静的アセット判定
function isStaticAsset(url) {
  const staticExtensions = ['.css', '.js', '.jpg', '.jpeg', '.png', '.gif', '.svg', '.woff', '.woff2']
  return staticExtensions.some(ext => url.pathname.endsWith(ext))
}

// フォールバックレスポンス
async function getFallbackResponse(request) {
  // HTMLページの場合はオフラインページを返す
  if (request.headers.get('Accept').includes('text/html')) {
    const fallbackResponse = await caches.match(FALLBACK_PAGE)
    if (fallbackResponse) {
      return fallbackResponse
    }
  }

  // それ以外はエラーレスポンス
  return new Response('Network error', {
    status: 408,
    headers: { 'Content-Type': 'text/plain' }
  })
}
```

#### offline.html (フォールバックページ)
```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>オフライン</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      display: flex;
      justify-content: center;
      align-items: center;
      height: 100vh;
      margin: 0;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    }
    .offline-container {
      text-align: center;
      background: white;
      padding: 60px 40px;
      border-radius: 12px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
      max-width: 500px;
    }
    .offline-icon {
      font-size: 80px;
      margin-bottom: 20px;
    }
    h1 {
      color: #333;
      margin-bottom: 15px;
    }
    p {
      color: #666;
      line-height: 1.6;
      margin-bottom: 25px;
    }
    button {
      background: #667eea;
      color: white;
      border: none;
      padding: 12px 30px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 16px;
      transition: background 0.3s;
    }
    button:hover {
      background: #5568d3;
    }
  </style>
</head>
<body>
  <div class="offline-container">
    <div class="offline-icon">📡</div>
    <h1>オフラインです</h1>
    <p>
      インターネット接続が利用できません。<br>
      接続を確認してから、もう一度お試しください。
    </p>
    <button onclick="location.reload()">再読み込み</button>
  </div>
</body>
</html>
```

#### index.html (デモページ)
```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Step 3: ネットワーク戦略</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="container">
    <h1>Step 3: ネットワーク戦略</h1>

    <div id="status" class="status info">Service Worker 状態確認中...</div>

    <div class="controls">
      <button onclick="registerSW()">Service Worker 登録</button>
      <button onclick="testStrategies()">戦略テスト</button>
      <button onclick="simulateOffline()">オフラインシミュレート</button>
    </div>

    <div class="strategy-demo">
      <h2>戦略ごとのテスト</h2>

      <div class="strategy-card">
        <h3>Cache First (静的リソース)</h3>
        <button onclick="testCacheFirst()">テスト実行</button>
        <div id="cache-first-result"></div>
      </div>

      <div class="strategy-card">
        <h3>Network First (動的コンテンツ)</h3>
        <button onclick="testNetworkFirst()">テスト実行</button>
        <div id="network-first-result"></div>
      </div>

      <div class="strategy-card">
        <h3>Stale While Revalidate</h3>
        <button onclick="testStaleWhileRevalidate()">テスト実行</button>
        <div id="swr-result"></div>
      </div>
    </div>

    <div id="output"></div>

    <div class="info-box">
      <h3>各戦略の特徴</h3>
      <ul>
        <li><strong>Cache First:</strong> 高速だが古い可能性</li>
        <li><strong>Network First:</strong> 最新だが遅い可能性</li>
        <li><strong>Stale While Revalidate:</strong> 速度と鮮度のバランス</li>
      </ul>
    </div>
  </div>

  <script src="app.js"></script>
</body>
</html>
```

## 🧪 動作確認手順

### 1. 基本動作テスト
1. Service Workerを登録
2. 「戦略テスト」をクリック
3. それぞれの戦略の動作を確認

### 2. Network First のテスト
1. 開発者ツール → Network タブ
2. Slow 3Gでスロットリング
3. Network Firstのリクエストを確認
4. タイムアウト後にキャッシュから返されることを確認

### 3. オフライン動作確認
1. 「オフラインシミュレート」をクリック
2. または開発者ツールで「Offline」チェック
3. 新しいページを開く
4. オフラインページが表示されることを確認

### 4. Stale While Revalidate テスト
1. コンソールを開く
2. Stale While Revalidateのリクエストを実行
3. 即座にキャッシュから返される
4. バックグラウンドで更新されるログを確認

## 📚 次のステップ

様々なキャッシング戦略を学びました。次は、これらを組み合わせて完全なオフライン機能を実装します。

次のステップ: [Step 4: オフライン機能の実装](04-offline-functionality.md)

オフラインページ、データの同期、ユーザーへの通知など、実用的なオフライン機能を学びます。
