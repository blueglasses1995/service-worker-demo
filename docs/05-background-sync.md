# Step 5: バックグラウンド同期

## 📋 このステップで学ぶこと

- Background Sync APIの使い方
- オフライン時のリクエスト保存
- 接続復帰時の自動再送信
- 確実なデータ送信の実装

## 🎯 メリット

### 1. 確実なデータ送信
- ネットワークエラー時も自動リトライ
- ユーザーが操作しなくても送信完了
- データロスの防止

### 2. 優れたUX
- 送信失敗を気にする必要なし
- ページを閉じても送信継続
- ストレスフリーな操作

### 3. バックグラウンド処理
- ブラウザが自動で最適なタイミングで実行
- バッテリーやネットワーク状況を考慮
- ユーザーの邪魔にならない

### 4. 開発の簡素化
- 手動リトライロジック不要
- エラーハンドリングをブラウザに委譲
- コードの簡潔化

## ⚠️ デメリット

### 1. ブラウザサポートの限定
- Safari未対応（2025年1月時点）
- Firefoxは部分的サポート
- フォールバック実装が必要

### 2. タイミングの不確実性
- ユーザーが指定したタイミングで実行されない
- ブラウザが決定する
- 即座の送信が必要な場合は不向き

### 3. デバッグの困難さ
- バックグラウンドでの動作
- タイミングの予測が難しい
- ログ確認が複雑

### 4. セキュリティ制約
- HTTPSが必須
- ユーザーの許可が必要な場合も
- クロスオリジン制約

## 🔧 技術的原理

### Background Sync API の仕組み

```
1. ユーザーがアクション実行（例: フォーム送信）
   ↓
2. オフライン or エラー発生
   ↓
3. Service Workerにsyncイベントを登録
   ↓
4. [ユーザーはページを閉じてもOK]
   ↓
5. ブラウザが接続復帰を検知
   ↓
6. Service Workerの'sync'イベント発火
   ↓
7. 保存されたリクエストを再送信
   ↓
8. 成功 → 完了 / 失敗 → 自動リトライ
```

### 基本的な使い方

#### クライアント側: sync を登録
```javascript
// Service Worker Registration が必要
const registration = await navigator.serviceWorker.ready

// 'sync' タグを登録
await registration.sync.register('sync-messages')
console.log('Sync registered')
```

#### Service Worker側: sync イベントを処理
```javascript
self.addEventListener('sync', event => {
  if (event.tag === 'sync-messages') {
    event.waitUntil(syncMessages())
  }
})

async function syncMessages() {
  // IndexedDBから未送信データを取得
  const unsent = await getUnsentMessages()

  // すべてを送信
  for (const message of unsent) {
    try {
      await fetch('/api/messages', {
        method: 'POST',
        body: JSON.stringify(message),
        headers: { 'Content-Type': 'application/json' }
      })
      await markAsSent(message.id)
    } catch (error) {
      // 失敗したらthrowして自動リトライ
      throw error
    }
  }
}
```

### IndexedDBとの組み合わせ

Background Syncは通常、IndexedDBと組み合わせて使います。

```javascript
// データをIndexedDBに保存
async function saveForSync(data) {
  const db = await openDB()
  const tx = db.transaction('outbox', 'readwrite')
  await tx.objectStore('outbox').add({
    data,
    timestamp: Date.now(),
    synced: false
  })

  // sync登録
  const registration = await navigator.serviceWorker.ready
  await registration.sync.register('sync-outbox')
}
```

### リトライメカニズム

```javascript
self.addEventListener('sync', event => {
  if (event.tag === 'sync-outbox') {
    event.waitUntil(
      syncOutbox()
        .catch(error => {
          console.error('Sync failed:', error)
          // throwすることで、ブラウザが自動リトライ
          throw error
        })
    )
  }
})
```

ブラウザは失敗時に自動的に以下のようにリトライします：
- 初回: すぐに
- 2回目: 数分後
- 3回目: さらに長い間隔
- 最終的に諦める（実装依存）

## 💡 ユースケース

### 1. チャットアプリ
- メッセージ送信の確実な実行
- オフライン時もメッセージ入力可能
- 接続復帰時に自動送信

### 2. フォーム送信
- アンケート回答
- お問い合わせフォーム
- 注文フォーム

### 3. SNS投稿
- 投稿作成
- いいね・コメント
- フォロー/アンフォロー

### 4. 分析データ送信
- アクセスログ
- イベントトラッキング
- エラーレポート

## 📝 実装例

### チャットアプリのバックグラウンド同期

#### app.js
```javascript
let db = null

// IndexedDB初期化
async function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ChatDB', 1)

    request.onsuccess = () => {
      db = request.result
      resolve(db)
    }

    request.onerror = () => reject(request.error)

    request.onupgradeneeded = (event) => {
      const database = event.target.result

      if (!database.objectStoreNames.contains('messages')) {
        database.createObjectStore('messages', {
          keyPath: 'id',
          autoIncrement: true
        })
      }

      if (!database.objectStoreNames.contains('outbox')) {
        const outbox = database.createObjectStore('outbox', {
          keyPath: 'id',
          autoIncrement: true
        })
        outbox.createIndex('synced', 'synced', { unique: false })
      }
    }
  })
}

// メッセージを送信
async function sendMessage(text) {
  const message = {
    text,
    timestamp: Date.now(),
    synced: false
  }

  // IndexedDBに保存
  const tx = db.transaction('outbox', 'readwrite')
  const store = tx.objectStore('outbox')
  await store.add(message)

  // UIに即座に表示（楽観的UI更新）
  displayMessage(message, false)

  // Background Syncを登録
  if ('sync' in registration) {
    try {
      await registration.sync.register('sync-messages')
      console.log('Sync registered')
    } catch (error) {
      console.error('Sync registration failed:', error)
      // フォールバック: 手動送信
      await manualSync()
    }
  } else {
    // Background Sync未対応: 即座に送信試行
    await manualSync()
  }
}

// 手動同期（フォールバック）
async function manualSync() {
  if (!navigator.onLine) {
    console.log('Offline - will sync later')
    return
  }

  const tx = db.transaction('outbox', 'readonly')
  const store = tx.objectStore('outbox')
  const index = store.index('synced')
  const unsynced = await index.getAll(false)

  for (const message of unsynced) {
    try {
      await fetch('/api/messages', {
        method: 'POST',
        body: JSON.stringify(message),
        headers: { 'Content-Type': 'application/json' }
      })
      await markAsSynced(message.id)
      updateMessageUI(message.id, true)
    } catch (error) {
      console.error('Send failed:', error)
    }
  }
}

// メッセージを同期済みにマーク
async function markAsSynced(id) {
  const tx = db.transaction('outbox', 'readwrite')
  const store = tx.objectStore('outbox')
  const message = await store.get(id)
  message.synced = true
  await store.put(message)
}

// UIにメッセージ表示
function displayMessage(message, synced) {
  const messagesDiv = document.getElementById('messages')
  const messageEl = document.createElement('div')
  messageEl.className = 'message'
  messageEl.dataset.id = message.id
  messageEl.innerHTML = `
    <p>${escapeHtml(message.text)}</p>
    <span class="timestamp">${new Date(message.timestamp).toLocaleTimeString()}</span>
    <span class="sync-status ${synced ? 'synced' : 'pending'}">
      ${synced ? '✓' : '⏳'}
    </span>
  `
  messagesDiv.appendChild(messageEl)
}

// メッセージのUI更新
function updateMessageUI(id, synced) {
  const messageEl = document.querySelector(`[data-id="${id}"]`)
  if (messageEl) {
    const status = messageEl.querySelector('.sync-status')
    status.className = `sync-status ${synced ? 'synced' : 'pending'}`
    status.textContent = synced ? '✓' : '⏳'
  }
}

// フォーム送信
document.getElementById('message-form').addEventListener('submit', async (e) => {
  e.preventDefault()
  const input = document.getElementById('message-input')
  const text = input.value.trim()

  if (text) {
    await sendMessage(text)
    input.value = ''
  }
})

// Service Worker からのメッセージ
navigator.serviceWorker.addEventListener('message', event => {
  if (event.data.type === 'sync-complete') {
    console.log('Sync complete:', event.data.messageId)
    updateMessageUI(event.data.messageId, true)
  }
})

// 初期化
let registration
(async () => {
  await initDB()

  if ('serviceWorker' in navigator) {
    registration = await navigator.serviceWorker.register('/examples/step5/sw.js')
    console.log('Service Worker registered')
  }
})()
```

#### sw.js
```javascript
const CACHE_NAME = 'chat-app-v1'

// インストール
self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting())
})

// アクティベーション
self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim())
})

// Background Sync
self.addEventListener('sync', event => {
  console.log('[SW] Sync event:', event.tag)

  if (event.tag === 'sync-messages') {
    event.waitUntil(syncMessages())
  }
})

// メッセージを同期
async function syncMessages() {
  console.log('[SW] Syncing messages...')

  const db = await openDB()
  const tx = db.transaction('outbox', 'readonly')
  const store = tx.objectStore('outbox')
  const index = store.index('synced')

  const unsynced = await new Promise((resolve, reject) => {
    const request = index.getAll(false)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

  console.log(`[SW] Found ${unsynced.length} unsynced messages`)

  for (const message of unsynced) {
    try {
      // サーバーに送信
      const response = await fetch('/api/messages', {
        method: 'POST',
        body: JSON.stringify(message),
        headers: { 'Content-Type': 'application/json' }
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      // 成功: 同期済みにマーク
      await markAsSynced(db, message.id)

      // クライアントに通知
      const clients = await self.clients.matchAll()
      clients.forEach(client => {
        client.postMessage({
          type: 'sync-complete',
          messageId: message.id
        })
      })

      console.log('[SW] Message synced:', message.id)

    } catch (error) {
      console.error('[SW] Sync failed for message:', message.id, error)
      // throwして自動リトライ
      throw error
    }
  }

  console.log('[SW] All messages synced')
}

// IndexedDB を開く
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ChatDB', 1)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// 同期済みにマーク
async function markAsSynced(db, id) {
  const tx = db.transaction('outbox', 'readwrite')
  const store = tx.objectStore('outbox')

  return new Promise((resolve, reject) => {
    const getRequest = store.get(id)

    getRequest.onsuccess = () => {
      const message = getRequest.result
      message.synced = true

      const putRequest = store.put(message)
      putRequest.onsuccess = () => resolve()
      putRequest.onerror = () => reject(putRequest.error)
    }

    getRequest.onerror = () => reject(getRequest.error)
  })
}
```

### フォールバック実装

Background Sync未対応ブラウザ用のフォールバック：

```javascript
async function sendWithFallback(data) {
  // 1. Background Syncを試す
  if ('sync' in navigator.serviceWorker && await checkSyncSupport()) {
    await saveToIndexedDB(data)
    const registration = await navigator.serviceWorker.ready
    await registration.sync.register('sync-data')
  }
  // 2. オンラインなら即座に送信
  else if (navigator.onLine) {
    await fetch('/api/data', {
      method: 'POST',
      body: JSON.stringify(data)
    })
  }
  // 3. オフラインなら保存してイベントリスナー登録
  else {
    await saveToIndexedDB(data)
    window.addEventListener('online', () => {
      manualSync()
    }, { once: true })
  }
}

async function checkSyncSupport() {
  try {
    const registration = await navigator.serviceWorker.ready
    return 'sync' in registration
  } catch {
    return false
  }
}
```

## 🧪 動作確認手順

### 1. Background Syncのテスト
1. Service Workerを登録
2. メッセージを送信
3. 開発者ツール → Application → Service Workers
4. 「Offline」にチェック
5. メッセージを複数送信（ローカルに保存される）
6. 「Offline」のチェックを外す
7. Service Workerが自動的に同期することを確認

### 2. デバッグ
```javascript
// Service Worker内でログを確認
console.log('[SW] Sync event triggered')

// クライアント側でsync状態を確認
navigator.serviceWorker.ready.then(reg => {
  reg.sync.getTags().then(tags => {
    console.log('Registered sync tags:', tags)
  })
})
```

## 📚 次のステップ

バックグラウンド同期を学びました。最後のステップは、ユーザーとのエンゲージメントを高めるプッシュ通知です。

次のステップ: [Step 6: プッシュ通知](06-push-notifications.md)
