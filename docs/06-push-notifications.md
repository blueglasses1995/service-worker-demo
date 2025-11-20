# Step 6: プッシュ通知

## 📋 このステップで学ぶこと

- Push APIの使い方
- Notifications APIの実装
- プッシュ通知の購読管理
- サーバーからの通知送信
- 通知のクリックイベント処理

## 🎯 メリット

### 1. ユーザーエンゲージメントの向上
- ユーザーを再訪問させる強力な手段
- タイムリーな情報提供
- ユーザー離脱の防止

### 2. リアルタイム通知
- 重要な更新を即座に通知
- チャットメッセージ、いいね、コメントなど
- 緊急情報の配信

### 3. ブラウザを閉じていても動作
- バックグラウンドで通知受信
- アプリを開いていなくても機能
- ネイティブアプリのような体験

### 4. パーソナライズ
- ユーザーごとにカスタマイズ可能
- セグメント配信
- A/Bテスト可能

## ⚠️ デメリット

### 1. ユーザー許可が必須
- 許可を得られないと使えない
- 許可リクエストのタイミングが重要
- 拒否されると再度求めにくい

### 2. スパムのリスク
- 過剰な通知はユーザー離れを招く
- ブランドイメージの低下
- 通知疲れ

### 3. 実装の複雑さ
- サーバー側の実装が必要
- VAPID鍵の管理
- 購読管理の複雑さ

### 4. プライバシーへの配慮
- 通知内容の機密性
- ユーザー追跡の懸念
- GDPR等のコンプライアンス

### 5. ブラウザごとの差異
- 表示方法が異なる
- サポート状況の違い
- iOS Safariの制限

## 🔧 技術的原理

### Push APIとNotifications APIの違い

- **Push API**: サーバーからService Workerへのメッセージ送信
- **Notifications API**: ユーザーへの視覚的な通知表示

```
サーバー → Push API → Service Worker → Notifications API → ユーザー
```

### プッシュ通知の流れ

```
1. ユーザーが通知を許可
   ↓
2. PushManagerでプッシュ購読を作成
   ↓
3. 購読情報（endpoint、鍵）を取得
   ↓
4. 購読情報をサーバーに送信して保存
   ↓
5. サーバーが通知を送信したい時
   ↓
6. Web Push Protocol でブラウザのプッシュサービスに送信
   ↓
7. ブラウザがService Workerの'push'イベント発火
   ↓
8. Service Workerが通知を表示
   ↓
9. ユーザーが通知をクリック
   ↓
10. 'notificationclick'イベント発火
```

### VAPIDキーの必要性

VAPID (Voluntary Application Server Identification) は、アプリケーションサーバーを識別するための鍵ペアです。

**目的:**
- サーバーの身元確認
- スパム防止
- 連絡先情報の提供

**生成方法:**
```bash
# web-pushライブラリを使用
npm install web-push -g
web-push generate-vapid-keys
```

### 購読の作成

```javascript
// 通知の許可を求める
const permission = await Notification.requestPermission()

if (permission === 'granted') {
  // Service Worker Registrationを取得
  const registration = await navigator.serviceWorker.ready

  // 購読を作成
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,  // 必須: 通知を必ず表示
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
  })

  // 購読情報をサーバーに送信
  await fetch('/api/subscribe', {
    method: 'POST',
    body: JSON.stringify(subscription),
    headers: { 'Content-Type': 'application/json' }
  })
}
```

### Service Workerでの受信

```javascript
// プッシュメッセージ受信
self.addEventListener('push', event => {
  const data = event.data.json()

  const options = {
    body: data.body,
    icon: '/icon.png',
    badge: '/badge.png',
    data: {
      url: data.url
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  )
})

// 通知クリック
self.addEventListener('notificationclick', event => {
  event.notification.close()

  event.waitUntil(
    clients.openWindow(event.notification.data.url)
  )
})
```

### サーバー側の実装 (Node.js)

```javascript
const webpush = require('web-push')

// VAPID鍵を設定
webpush.setVapidDetails(
  'mailto:example@yourdomain.com',
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
)

// 通知を送信
app.post('/api/send-notification', async (req, res) => {
  const { subscription, title, body, url } = req.body

  const payload = JSON.stringify({
    title,
    body,
    url
  })

  try {
    await webpush.sendNotification(subscription, payload)
    res.status(200).json({ success: true })
  } catch (error) {
    console.error('Push failed:', error)
    res.status(500).json({ error: error.message })
  }
})
```

## 💡 ユースケース

### 1. SNSアプリ
- 新しいフォロワー通知
- いいね、コメント通知
- ダイレクトメッセージ

### 2. ECサイト
- カート放棄のリマインダー
- セール・特価情報
- 注文状況の更新

### 3. ニュースサイト
- 速報ニュース
- 興味のあるトピック更新
- 記事の公開通知

### 4. メッセージングアプリ
- 新着メッセージ
- 通話リクエスト
- グループ招待

### 5. 生産性アプリ
- タスクのリマインダー
- 締め切り通知
- 共同作業者の更新

## 📝 実装例

### クライアント側の完全実装

#### index.html
```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Step 6: プッシュ通知</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="container">
    <h1>プッシュ通知デモ</h1>

    <div id="status" class="status info">
      通知の状態を確認中...
    </div>

    <div class="notification-controls">
      <h2>通知の管理</h2>

      <div class="permission-status">
        <p>通知の許可状態: <strong id="permission-status">確認中...</strong></p>
      </div>

      <button id="enable-notifications" disabled>通知を有効にする</button>
      <button id="disable-notifications" disabled>通知を無効にする</button>
      <button id="test-notification">テスト通知を送信</button>
    </div>

    <div class="subscription-info">
      <h3>購読情報</h3>
      <pre id="subscription-json">購読していません</pre>
    </div>

    <div class="info-box">
      <h3>プッシュ通知について</h3>
      <ul>
        <li>ブラウザを閉じていても通知を受け取れます</li>
        <li>重要な更新をリアルタイムで通知できます</li>
        <li>通知の許可が必要です</li>
        <li>いつでも無効にできます</li>
      </ul>
    </div>
  </div>

  <script src="app.js"></script>
</body>
</html>
```

#### app.js
```javascript
// 公開VAPIDキー（実際のアプリではサーバーから取得）
const PUBLIC_VAPID_KEY = 'YOUR_PUBLIC_VAPID_KEY_HERE'

let registration = null
let subscription = null

// Base64からUint8Arrayに変換
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4)
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/')

  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

// 通知の許可状態を更新
function updatePermissionStatus() {
  const statusElement = document.getElementById('permission-status')
  const enableBtn = document.getElementById('enable-notifications')
  const disableBtn = document.getElementById('disable-notifications')

  const permission = Notification.permission

  statusElement.textContent = {
    'granted': '許可済み',
    'denied': '拒否',
    'default': '未設定'
  }[permission] || permission

  // ボタンの有効/無効
  enableBtn.disabled = permission === 'granted'
  disableBtn.disabled = permission !== 'granted'
}

// 購読情報を表示
function displaySubscription(sub) {
  const element = document.getElementById('subscription-json')
  if (sub) {
    element.textContent = JSON.stringify(sub.toJSON(), null, 2)
  } else {
    element.textContent = '購読していません'
  }
}

// 通知を有効にする
async function enableNotifications() {
  try {
    // 許可を求める
    const permission = await Notification.requestPermission()

    if (permission !== 'granted') {
      updateStatus('通知が許可されませんでした', 'error')
      return
    }

    // Service Workerの準備を待つ
    registration = await navigator.serviceWorker.ready

    // 既存の購読があるか確認
    subscription = await registration.pushManager.getSubscription()

    if (!subscription) {
      // 新しい購読を作成
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(PUBLIC_VAPID_KEY)
      })

      // サーバーに送信
      await fetch('/api/subscribe', {
        method: 'POST',
        body: JSON.stringify(subscription),
        headers: { 'Content-Type': 'application/json' }
      })
    }

    updateStatus('通知が有効になりました', 'success')
    displaySubscription(subscription)
    updatePermissionStatus()

  } catch (error) {
    console.error('Enable notifications failed:', error)
    updateStatus('エラー: ' + error.message, 'error')
  }
}

// 通知を無効にする
async function disableNotifications() {
  try {
    if (!subscription) {
      subscription = await registration.pushManager.getSubscription()
    }

    if (subscription) {
      // 購読を解除
      await subscription.unsubscribe()

      // サーバーに通知
      await fetch('/api/unsubscribe', {
        method: 'POST',
        body: JSON.stringify(subscription),
        headers: { 'Content-Type': 'application/json' }
      })

      subscription = null
      updateStatus('通知が無効になりました', 'info')
      displaySubscription(null)
    }

  } catch (error) {
    console.error('Disable notifications failed:', error)
    updateStatus('エラー: ' + error.message, 'error')
  }
}

// テスト通知を送信
async function sendTestNotification() {
  if (!subscription) {
    updateStatus('先に通知を有効にしてください', 'error')
    return
  }

  try {
    // サーバーにテスト通知を要求
    await fetch('/api/send-notification', {
      method: 'POST',
      body: JSON.stringify({
        subscription,
        title: 'テスト通知',
        body: 'これはテスト通知です',
        url: '/'
      }),
      headers: { 'Content-Type': 'application/json' }
    })

    updateStatus('テスト通知を送信しました', 'success')

  } catch (error) {
    console.error('Send notification failed:', error)
    updateStatus('エラー: ' + error.message, 'error')
  }
}

// ステータス更新
function updateStatus(message, type) {
  const statusDiv = document.getElementById('status')
  statusDiv.textContent = message
  statusDiv.className = `status ${type}`
}

// イベントリスナー
document.getElementById('enable-notifications').addEventListener('click', enableNotifications)
document.getElementById('disable-notifications').addEventListener('click', disableNotifications)
document.getElementById('test-notification').addEventListener('click', sendTestNotification)

// 初期化
(async () => {
  // Service Worker サポートチェック
  if (!('serviceWorker' in navigator)) {
    updateStatus('このブラウザはService Workerをサポートしていません', 'error')
    return
  }

  // Push API サポートチェック
  if (!('PushManager' in window)) {
    updateStatus('このブラウザはプッシュ通知をサポートしていません', 'error')
    return
  }

  // Service Worker登録
  try {
    registration = await navigator.serviceWorker.register('/examples/step6/sw.js')
    console.log('Service Worker registered')

    // 現在の購読を確認
    await navigator.serviceWorker.ready
    subscription = await registration.pushManager.getSubscription()

    updatePermissionStatus()
    displaySubscription(subscription)

    if (subscription) {
      updateStatus('プッシュ通知は有効です', 'success')
    } else {
      updateStatus('プッシュ通知を有効にしてください', 'info')
    }

  } catch (error) {
    console.error('Service Worker registration failed:', error)
    updateStatus('初期化エラー: ' + error.message, 'error')
  }
})()
```

#### sw.js
```javascript
// プッシュ通知受信
self.addEventListener('push', event => {
  console.log('[SW] Push received')

  let data = {
    title: '新しい通知',
    body: 'メッセージがあります',
    icon: '/icon.png',
    badge: '/badge.png',
    url: '/'
  }

  // ペイロードがあれば解析
  if (event.data) {
    try {
      data = event.data.json()
    } catch (e) {
      data.body = event.data.text()
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || '/icon.png',
    badge: data.badge || '/badge.png',
    data: {
      url: data.url || '/',
      dateOfArrival: Date.now()
    },
    actions: [
      { action: 'open', title: '開く' },
      { action: 'close', title: '閉じる' }
    ],
    tag: data.tag || 'default',
    requireInteraction: false,
    vibrate: [200, 100, 200]
  }

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  )
})

// 通知クリック
self.addEventListener('notificationclick', event => {
  console.log('[SW] Notification clicked:', event.action)

  event.notification.close()

  if (event.action === 'close') {
    return
  }

  // URLを開く
  const urlToOpen = event.notification.data.url

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(windowClients => {
        // 既に開いているウィンドウがあればフォーカス
        for (let client of windowClients) {
          if (client.url === urlToOpen && 'focus' in client) {
            return client.focus()
          }
        }
        // なければ新しいウィンドウを開く
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen)
        }
      })
  )
})

// 通知を閉じた時
self.addEventListener('notificationclose', event => {
  console.log('[SW] Notification closed:', event.notification.tag)

  // アナリティクスに送信など
  event.waitUntil(
    fetch('/api/notification-closed', {
      method: 'POST',
      body: JSON.stringify({
        tag: event.notification.tag,
        timestamp: Date.now()
      }),
      headers: { 'Content-Type': 'application/json' }
    }).catch(err => console.error('Analytics failed:', err))
  )
})
```

## 🧪 動作確認手順

### 1. ローカルテスト環境のセットアップ

サーバー側も必要なので、簡単なNode.jsサーバーを作成：

```javascript
// server.js
const express = require('express')
const webpush = require('web-push')
const bodyParser = require('body-parser')

const app = express()
app.use(bodyParser.json())
app.use(express.static('public'))

// VAPID鍵を生成
const vapidKeys = webpush.generateVAPIDKeys()
console.log('Public Key:', vapidKeys.publicKey)
console.log('Private Key:', vapidKeys.privateKey)

webpush.setVapidDetails(
  'mailto:example@test.com',
  vapidKeys.publicKey,
  vapidKeys.privateKey
)

// 購読を保存（実際はデータベースを使用）
const subscriptions = []

app.post('/api/subscribe', (req, res) => {
  const subscription = req.body
  subscriptions.push(subscription)
  res.status(201).json({ success: true })
})

app.post('/api/send-notification', async (req, res) => {
  const { subscription, title, body, url } = req.body

  const payload = JSON.stringify({ title, body, url })

  try {
    await webpush.sendNotification(subscription, payload)
    res.status(200).json({ success: true })
  } catch (error) {
    console.error('Push error:', error)
    res.status(500).json({ error: error.message })
  }
})

app.listen(3000, () => {
  console.log('Server running on http://localhost:3000')
})
```

### 2. テスト手順

1. サーバー起動: `node server.js`
2. ブラウザで `http://localhost:3000` を開く
3. 「通知を有効にする」をクリック
4. 許可ダイアログで「許可」を選択
5. 「テスト通知を送信」をクリック
6. 通知が表示されることを確認

## 📚 まとめ

おめでとうございます！Service Workerの全6ステップを完了しました。

### 学んだこと
1. **Step 1**: Service Workerの基本とライフサイクル
2. **Step 2**: Cache First戦略
3. **Step 3**: 様々なネットワーク戦略
4. **Step 4**: 完全なオフライン機能
5. **Step 5**: バックグラウンド同期
6. **Step 6**: プッシュ通知

### 次のステップ

これらの知識を組み合わせて、フル機能のPWA（Progressive Web App）を構築できます：

- **Workbox**: Googleが提供するService Workerライブラリ
- **PWA Builder**: PWA作成ツール
- **Web App Manifest**: インストール可能なWebアプリ
- **パフォーマンス最適化**: Lighthouse等のツールで測定

Happy Coding! 🚀
