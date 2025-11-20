# Step 4: オフライン機能の実装

## 📋 このステップで学ぶこと

- 完全なオフライン体験の構築
- オフライン状態の検知
- IndexedDBを使ったデータ保存
- オフライン時のユーザーフィードバック

## 🎯 メリット

### 1. 中断のないユーザー体験
- ネットワーク状態に関わらず利用可能
- 地下鉄やトンネルでも動作
- 不安定な回線でもスムーズ

### 2. データロスの防止
- オフライン時のデータをローカル保存
- 接続復帰時に自動同期
- ユーザーの作業が失われない

### 3. アプリライクな体験
- ネイティブアプリのような動作
- PWAとしての価値向上
- インストール可能なWebアプリ

### 4. 信頼性の向上
- サーバーダウン時も動作
- 災害時などの緊急時にも利用可能
- ユーザーからの信頼獲得

## ⚠️ デメリット

### 1. 実装の複雑さ
- オンライン/オフラインの状態管理
- データ同期ロジック
- 競合解決の処理

### 2. ストレージの制限
- IndexedDBの容量制限
- デバイスのストレージ依存
- 大量データの扱いが困難

### 3. 同期の課題
- 複数デバイス間の同期
- データの競合
- サーバーとの一貫性

### 4. テストの困難さ
- オフラインシナリオのテスト
- エッジケースの多さ
- デバッグの複雑化

## 🔧 技術的原理

### オフライン検知

```javascript
// ネットワーク状態の監視
window.addEventListener('online', () => {
  console.log('オンラインになりました')
  // 同期処理を実行
})

window.addEventListener('offline', () => {
  console.log('オフラインになりました')
  // UIを更新
})

// 現在の状態を確認
if (navigator.onLine) {
  console.log('オンライン')
} else {
  console.log('オフライン')
}
```

### IndexedDBの活用

Service WorkerではlocalStorageが使えないため、IndexedDBを使用します。

```javascript
// データベースを開く
const openDB = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('OfflineDB', 1)

    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)

    request.onupgradeneeded = (event) => {
      const db = event.target.result
      if (!db.objectStoreNames.contains('posts')) {
        db.createObjectStore('posts', { keyPath: 'id', autoIncrement: true })
      }
    }
  })
}

// データを保存
const saveData = async (data) => {
  const db = await openDB()
  const transaction = db.transaction(['posts'], 'readwrite')
  const store = transaction.objectStore('posts')
  return store.add(data)
}

// データを取得
const getData = async () => {
  const db = await openDB()
  const transaction = db.transaction(['posts'], 'readonly')
  const store = transaction.objectStore('posts')
  return new Promise((resolve, reject) => {
    const request = store.getAll()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
```

### オフライン時のユーザーインタラクション

```javascript
// フォーム送信をオフラインでも受け付ける
document.getElementById('myForm').addEventListener('submit', async (e) => {
  e.preventDefault()

  const formData = new FormData(e.target)
  const data = Object.fromEntries(formData)

  try {
    if (navigator.onLine) {
      // オンライン: 即座に送信
      await fetch('/api/submit', {
        method: 'POST',
        body: JSON.stringify(data),
        headers: { 'Content-Type': 'application/json' }
      })
      showMessage('送信しました')
    } else {
      // オフライン: ローカル保存
      await saveToIndexedDB(data)
      showMessage('オフラインです。接続時に送信されます')
    }
  } catch (error) {
    // エラー時もローカル保存
    await saveToIndexedDB(data)
    showMessage('エラーが発生しました。後で再送信されます')
  }
})
```

## 💡 ユースケース

### 1. メモアプリ
- オフラインでもメモを作成・編集
- 接続時に自動同期
- データロスなし

### 2. タスク管理アプリ
- オフラインでタスク追加
- 完了状態の更新
- チーム同期

### 3. ブログリーダー
- 記事のオフライン閲覧
- 後で読むリスト
- 検索機能

### 4. 位置情報アプリ
- GPSデータのローカル記録
- オフラインマップ
- 接続時にデータアップロード

## 📝 実装例

### 完全なオフライン対応アプリ

#### index.html
```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Step 4: オフライン機能</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="container">
    <!-- オンライン/オフライン表示 -->
    <div id="connection-status" class="status-bar online">
      <span class="status-icon">●</span>
      <span class="status-text">オンライン</span>
    </div>

    <h1>オフライン対応メモアプリ</h1>

    <!-- メモ入力フォーム -->
    <form id="note-form">
      <input type="text" id="note-title" placeholder="タイトル" required>
      <textarea id="note-content" placeholder="内容" required></textarea>
      <button type="submit">保存</button>
    </form>

    <!-- 同期状態 -->
    <div id="sync-status"></div>

    <!-- メモ一覧 -->
    <div id="notes-list"></div>
  </div>

  <script src="app.js"></script>
</body>
</html>
```

#### app.js
```javascript
let db = null

// IndexedDBの初期化
async function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('NotesDB', 1)

    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      db = request.result
      resolve(db)
    }

    request.onupgradeneeded = (event) => {
      const database = event.target.result

      // メモストア
      if (!database.objectStoreNames.contains('notes')) {
        const notesStore = database.createObjectStore('notes', {
          keyPath: 'id',
          autoIncrement: true
        })
        notesStore.createIndex('synced', 'synced', { unique: false })
        notesStore.createIndex('timestamp', 'timestamp', { unique: false })
      }
    }
  })
}

// メモを保存
async function saveNote(title, content) {
  const note = {
    title,
    content,
    timestamp: Date.now(),
    synced: false
  }

  const transaction = db.transaction(['notes'], 'readwrite')
  const store = transaction.objectStore('notes')
  const request = store.add(note)

  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      note.id = request.result
      resolve(note)
    }
    request.onerror = () => reject(request.error)
  })
}

// すべてのメモを取得
async function getAllNotes() {
  const transaction = db.transaction(['notes'], 'readonly')
  const store = transaction.objectStore('notes')
  const request = store.getAll()

  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// 未同期のメモを取得
async function getUnsyncedNotes() {
  const transaction = db.transaction(['notes'], 'readonly')
  const store = transaction.objectStore('notes')
  const index = store.index('synced')
  const request = index.getAll(false)

  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// メモを同期済みにマーク
async function markAsSynced(noteId) {
  const transaction = db.transaction(['notes'], 'readwrite')
  const store = transaction.objectStore('notes')
  const request = store.get(noteId)

  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      const note = request.result
      note.synced = true
      const updateRequest = store.put(note)
      updateRequest.onsuccess = () => resolve()
      updateRequest.onerror = () => reject(updateRequest.error)
    }
    request.onerror = () => reject(request.error)
  })
}

// サーバーと同期
async function syncWithServer() {
  if (!navigator.onLine) {
    console.log('オフラインのため同期できません')
    return
  }

  const unsyncedNotes = await getUnsyncedNotes()
  if (unsyncedNotes.length === 0) {
    console.log('同期するデータがありません')
    return
  }

  updateSyncStatus(`${unsyncedNotes.length}件を同期中...`)

  for (const note of unsyncedNotes) {
    try {
      // サーバーに送信（デモ用にモック）
      await mockServerSync(note)
      await markAsSynced(note.id)
      console.log('同期完了:', note.title)
    } catch (error) {
      console.error('同期失敗:', error)
    }
  }

  updateSyncStatus('同期完了')
  setTimeout(() => updateSyncStatus(''), 2000)
}

// サーバー同期のモック
async function mockServerSync(note) {
  return new Promise((resolve) => {
    setTimeout(() => {
      console.log('サーバーに送信:', note)
      resolve()
    }, 500)
  })
}

// メモ一覧を表示
async function displayNotes() {
  const notes = await getAllNotes()
  const notesList = document.getElementById('notes-list')

  notesList.innerHTML = notes
    .sort((a, b) => b.timestamp - a.timestamp)
    .map(note => `
      <div class="note-card ${note.synced ? '' : 'unsynced'}">
        <h3>${escapeHtml(note.title)}</h3>
        <p>${escapeHtml(note.content)}</p>
        <div class="note-meta">
          <span>${new Date(note.timestamp).toLocaleString()}</span>
          ${note.synced ? '<span class="synced-badge">✓ 同期済み</span>' : '<span class="unsynced-badge">未同期</span>'}
        </div>
      </div>
    `)
    .join('')
}

// 接続状態を更新
function updateConnectionStatus() {
  const statusBar = document.getElementById('connection-status')
  const statusText = statusBar.querySelector('.status-text')

  if (navigator.onLine) {
    statusBar.className = 'status-bar online'
    statusText.textContent = 'オンライン'
  } else {
    statusBar.className = 'status-bar offline'
    statusText.textContent = 'オフライン'
  }
}

// 同期状態を更新
function updateSyncStatus(message) {
  const syncStatus = document.getElementById('sync-status')
  syncStatus.textContent = message
}

// HTMLエスケープ
function escapeHtml(text) {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}

// フォーム送信
document.getElementById('note-form').addEventListener('submit', async (e) => {
  e.preventDefault()

  const title = document.getElementById('note-title').value
  const content = document.getElementById('note-content').value

  try {
    await saveNote(title, content)
    await displayNotes()

    // フォームをクリア
    e.target.reset()

    // オンラインなら即座に同期
    if (navigator.onLine) {
      await syncWithServer()
    } else {
      updateSyncStatus('オフラインです。接続時に同期されます')
      setTimeout(() => updateSyncStatus(''), 3000)
    }
  } catch (error) {
    console.error('保存失敗:', error)
    alert('メモの保存に失敗しました')
  }
})

// オンライン/オフラインイベント
window.addEventListener('online', () => {
  updateConnectionStatus()
  updateSyncStatus('オンラインになりました。同期中...')
  syncWithServer()
})

window.addEventListener('offline', () => {
  updateConnectionStatus()
  updateSyncStatus('オフラインになりました')
  setTimeout(() => updateSyncStatus(''), 3000)
})

// 初期化
(async () => {
  try {
    await initDB()
    await displayNotes()
    updateConnectionStatus()

    // Service Worker登録
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.register('/examples/step4/sw.js')
      console.log('Service Worker registered')
    }
  } catch (error) {
    console.error('初期化失敗:', error)
  }
})()
```

#### sw.js
```javascript
const CACHE_VERSION = 'v1'
const CACHE_NAME = `offline-app-${CACHE_VERSION}`

const ASSETS = [
  '/examples/step4/',
  '/examples/step4/index.html',
  '/examples/step4/style.css',
  '/examples/step4/app.js'
]

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.startsWith('offline-app-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(response => response || fetch(event.request))
  )
})
```

## 📚 次のステップ

オフライン機能の実装を学びました。次はバックグラウンド同期を使って、より高度な同期処理を実装します。

次のステップ: [Step 5: バックグラウンド同期](05-background-sync.md)
