# Step 1: 基本的なService Worker登録とライフサイクル

## 📋 このステップで学ぶこと

- Service Workerの登録方法
- ライフサイクルイベント（install, activate）
- ブラウザ開発者ツールでの確認方法
- エラーハンドリング

## 🎯 メリット

### 1. アプリケーションの基盤構築
- Service Workerの基本的な仕組みを理解できる
- 以降のステップで必要な土台を作れる

### 2. ライフサイクル管理
- アプリケーションのバージョン管理が可能になる
- 更新時の挙動を制御できる

### 3. デバッグ能力の向上
- 開発者ツールでService Workerの状態を確認できる
- 問題の早期発見と解決が可能

## ⚠️ デメリット

### 1. HTTPS環境が必須
- 本番環境ではHTTPSが必要（コスト・設定の手間）
- localhostは例外として許可

### 2. キャッシュの管理
- 古いService Workerが残り続ける可能性
- 適切なバージョン管理が必要

### 3. デバッグの複雑さ
- 通常のJavaScriptとは異なるライフサイクル
- 更新タイミングの理解が必要

### 4. ブラウザサポート
- 古いブラウザでは動作しない
- 機能検出とフォールバックが必要

## 🔧 技術的原理

### Service Worker登録の流れ

```
1. メインスレッド
   ↓ navigator.serviceWorker.register()
2. ブラウザがスクリプトをダウンロード
   ↓
3. スクリプトの解析と検証
   ↓
4. install イベント発火
   ↓
5. 既存のSWがなければactivate イベント発火
   ↓
6. Service Worker がアクティブ状態に
```

### ライフサイクルの詳細

#### 1. Registration（登録）
```javascript
navigator.serviceWorker.register('/sw.js')
  .then(registration => {
    console.log('登録成功:', registration.scope)
  })
  .catch(error => {
    console.error('登録失敗:', error)
  })
```

**ポイント:**
- ページ読み込み時に毎回呼ばれても問題ない
- ブラウザが自動的に重複を防ぐ
- スコープはデフォルトでスクリプトの場所

#### 2. Installation（インストール）
```javascript
self.addEventListener('install', event => {
  console.log('Service Worker インストール中')

  event.waitUntil(
    // 初期化処理（キャッシュのセットアップなど）
    Promise.resolve()
  )
})
```

**重要な概念:**
- `event.waitUntil()`: Promiseが解決されるまでインストールを延長
- インストール失敗時は古いService Workerが引き続き動作
- この段階ではまだページを制御していない

#### 3. Activation（アクティベーション）
```javascript
self.addEventListener('activate', event => {
  console.log('Service Worker アクティブ化')

  event.waitUntil(
    // クリーンアップ処理（古いキャッシュの削除など）
    Promise.resolve()
  )
})
```

**重要な概念:**
- 古いService Workerが制御しているページが全て閉じられた後に発火
- 新しいバージョンへの移行タイミング
- `clients.claim()` で即座に制御を取得可能

### スコープの仕組み

Service Workerは特定の「スコープ」内のページのみを制御します。

```javascript
// /app/ 配下のページのみ制御
navigator.serviceWorker.register('/sw.js', {
  scope: '/app/'
})
```

**ルール:**
1. スコープはService Workerスクリプトの場所以下に限定
2. デフォルトスコープはスクリプトのディレクトリ
3. より広いスコープを設定する場合は`Service-Worker-Allowed`ヘッダーが必要

### 更新のメカニズム

Service Workerは以下の場合に更新チェックされます:

1. **ページナビゲーション**: スコープ内のページへの遷移時
2. **24時間経過**: 最後のチェックから24時間後
3. **手動更新**: `registration.update()` 呼び出し時

**バイトディフ比較:**
- ブラウザがService Workerファイルを再取得
- 1バイトでも変更があれば新しいバージョンとして扱う
- HTTPキャッシュを使用（Cache-Controlヘッダーに注意）

## 💡 ユースケース

### 1. PWAの基盤構築
Progressive Web Appを作る際の最初のステップ

### 2. オフライン対応の準備
後続ステップでキャッシュ機能を追加するための土台

### 3. バージョン管理システム
アプリケーションのバージョンを管理し、段階的に更新

### 4. 開発環境のセットアップ
ローカル開発環境でService Workerの動作を確認

## 📝 実装例

### 基本的な実装

#### index.html
```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Step 1: Service Worker 基本登録</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      max-width: 800px;
      margin: 50px auto;
      padding: 20px;
      background: #f5f5f5;
    }
    .container {
      background: white;
      padding: 30px;
      border-radius: 8px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    .status {
      padding: 10px;
      margin: 10px 0;
      border-radius: 4px;
      font-weight: bold;
    }
    .success {
      background: #d4edda;
      color: #155724;
    }
    .error {
      background: #f8d7da;
      color: #721c24;
    }
    .info {
      background: #d1ecf1;
      color: #0c5460;
    }
    button {
      padding: 10px 20px;
      margin: 5px;
      border: none;
      border-radius: 4px;
      background: #007bff;
      color: white;
      cursor: pointer;
      font-size: 14px;
    }
    button:hover {
      background: #0056b3;
    }
    #log {
      background: #f8f9fa;
      padding: 15px;
      border-radius: 4px;
      margin-top: 20px;
      font-family: monospace;
      font-size: 12px;
      max-height: 300px;
      overflow-y: auto;
    }
    .log-entry {
      margin: 5px 0;
      padding: 5px;
      border-left: 3px solid #007bff;
      padding-left: 10px;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>Step 1: Service Worker 基本登録</h1>

    <div id="status" class="status info">
      Service Worker の状態を確認中...
    </div>

    <div>
      <h2>操作</h2>
      <button onclick="registerServiceWorker()">Service Worker を登録</button>
      <button onclick="unregisterServiceWorker()">登録解除</button>
      <button onclick="checkStatus()">状態確認</button>
      <button onclick="clearLog()">ログクリア</button>
    </div>

    <div id="log"></div>

    <div style="margin-top: 30px; padding: 15px; background: #fff3cd; border-radius: 4px;">
      <h3>開発者ツールでの確認方法</h3>
      <ol>
        <li>ブラウザの開発者ツールを開く（F12）</li>
        <li>「Application」タブ → 「Service Workers」</li>
        <li>登録されているService Workerの状態を確認</li>
        <li>「Console」タブでログメッセージを確認</li>
      </ol>
    </div>
  </div>

  <script src="app.js"></script>
</body>
</html>
```

#### app.js
```javascript
// ログ出力用のヘルパー関数
function addLog(message, type = 'info') {
  const logDiv = document.getElementById('log')
  const entry = document.createElement('div')
  entry.className = 'log-entry'
  entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`
  logDiv.appendChild(entry)
  logDiv.scrollTop = logDiv.scrollHeight
  console.log(message)
}

// ステータス表示を更新
function updateStatus(message, type = 'info') {
  const statusDiv = document.getElementById('status')
  statusDiv.textContent = message
  statusDiv.className = `status ${type}`
}

// Service Worker を登録
async function registerServiceWorker() {
  // Service Worker サポートチェック
  if (!('serviceWorker' in navigator)) {
    updateStatus('このブラウザはService Workerをサポートしていません', 'error')
    addLog('Service Worker not supported', 'error')
    return
  }

  try {
    addLog('Service Worker の登録を開始します...')

    const registration = await navigator.serviceWorker.register('/sw.js')

    addLog(`登録成功: ${registration.scope}`)
    updateStatus('Service Worker が正常に登録されました', 'success')

    // 登録状態のイベントリスナー
    registration.addEventListener('updatefound', () => {
      addLog('新しいService Workerが見つかりました')
      const newWorker = registration.installing

      newWorker.addEventListener('statechange', () => {
        addLog(`Service Worker の状態: ${newWorker.state}`)
      })
    })

    // 現在のService Workerの状態を確認
    if (registration.installing) {
      addLog('Service Worker: installing')
    } else if (registration.waiting) {
      addLog('Service Worker: waiting')
    } else if (registration.active) {
      addLog('Service Worker: active')
    }

  } catch (error) {
    addLog(`登録失敗: ${error.message}`, 'error')
    updateStatus('Service Worker の登録に失敗しました', 'error')
    console.error('Service Worker registration failed:', error)
  }
}

// Service Worker の登録を解除
async function unregisterServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    return
  }

  try {
    const registration = await navigator.serviceWorker.getRegistration()

    if (registration) {
      const result = await registration.unregister()
      if (result) {
        addLog('Service Worker の登録を解除しました')
        updateStatus('Service Worker が登録解除されました', 'info')
      }
    } else {
      addLog('登録されているService Workerがありません')
      updateStatus('登録されているService Workerがありません', 'info')
    }
  } catch (error) {
    addLog(`登録解除失敗: ${error.message}`, 'error')
    console.error('Unregister failed:', error)
  }
}

// 現在の状態を確認
async function checkStatus() {
  if (!('serviceWorker' in navigator)) {
    updateStatus('Service Worker はサポートされていません', 'error')
    return
  }

  const registration = await navigator.serviceWorker.getRegistration()

  if (registration) {
    addLog(`スコープ: ${registration.scope}`)

    if (registration.installing) {
      addLog('状態: インストール中')
      updateStatus('Service Worker: インストール中', 'info')
    } else if (registration.waiting) {
      addLog('状態: 待機中（ページを閉じると有効化されます）')
      updateStatus('Service Worker: 待機中', 'info')
    } else if (registration.active) {
      addLog('状態: アクティブ')
      updateStatus('Service Worker: アクティブ', 'success')
    }
  } else {
    addLog('Service Worker は登録されていません')
    updateStatus('Service Worker: 未登録', 'info')
  }
}

// ログをクリア
function clearLog() {
  document.getElementById('log').innerHTML = ''
}

// Service Worker からのメッセージを受信
navigator.serviceWorker.addEventListener('message', event => {
  addLog(`SW からのメッセージ: ${event.data}`)
})

// ページ読み込み時に状態を確認
window.addEventListener('load', () => {
  checkStatus()
})
```

#### sw.js (Service Worker本体)
```javascript
const VERSION = 'v1.0.0'

// インストールイベント
self.addEventListener('install', event => {
  console.log(`[SW ${VERSION}] Installing...`)

  event.waitUntil(
    Promise.resolve().then(() => {
      console.log(`[SW ${VERSION}] Install completed`)

      // すぐにアクティブ化したい場合（開発時のみ推奨）
      // return self.skipWaiting()
    })
  )
})

// アクティベーションイベント
self.addEventListener('activate', event => {
  console.log(`[SW ${VERSION}] Activating...`)

  event.waitUntil(
    Promise.resolve().then(() => {
      console.log(`[SW ${VERSION}] Activated`)

      // すぐに全てのクライアントを制御したい場合
      // return self.clients.claim()
    })
  )
})

// メッセージ受信（デバッグ用）
self.addEventListener('message', event => {
  console.log(`[SW ${VERSION}] Message received:`, event.data)

  // クライアントに返信
  event.source.postMessage(`Echo: ${event.data}`)
})
```

## 🧪 動作確認手順

### 1. ファイルの配置
```
/step1/
  ├── index.html
  ├── app.js
  └── sw.js
```

### 2. ローカルサーバーの起動
```bash
# Python 3
cd step1
python -m http.server 8000

# または Node.js
npx http-server -p 8000
```

### 3. ブラウザでアクセス
```
http://localhost:8000
```

### 4. 動作確認項目

#### ✅ 基本動作
1. 「Service Worker を登録」ボタンをクリック
2. ステータスが「アクティブ」になることを確認
3. ログにインストール・アクティベーションメッセージが表示されることを確認

#### ✅ 開発者ツール確認
1. F12で開発者ツールを開く
2. Application → Service Workers
3. 登録されているService Workerを確認
4. Console タブでログメッセージを確認

#### ✅ 更新の動作
1. `sw.js` のVERSIONを変更（例: 'v1.0.1'）
2. ページをリロード
3. 新しいService Workerが「waiting」状態になることを確認
4. すべてのタブを閉じて再度開く
5. 新しいバージョンがアクティブになることを確認

#### ✅ 登録解除
1. 「登録解除」ボタンをクリック
2. Service Workerが解除されることを確認

## 🐛 よくある問題とデバッグ

### 問題1: Service Workerが登録されない

**原因:**
- HTTPSでない（localhost以外）
- パスが間違っている
- JavaScriptエラー

**解決方法:**
```javascript
// 詳細なエラーログを追加
navigator.serviceWorker.register('/sw.js')
  .catch(error => {
    console.error('Registration failed:', error)
    console.error('Error name:', error.name)
    console.error('Error message:', error.message)
  })
```

### 問題2: Service Workerが更新されない

**原因:**
- ブラウザのキャッシュ
- `sw.js`が変更されていない

**解決方法:**
```javascript
// 開発時は強制更新
registration.update()

// または開発者ツールで「Update on reload」を有効化
```

### 問題3: 古いService Workerが残る

**解決方法:**
```javascript
// sw.js で即座にアクティブ化
self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim())
})
```

## 📚 次のステップ

Service Workerの基本的な登録とライフサイクルを理解できました。

次のステップ: [Step 2: キャッシング戦略（Cache First）](02-caching-strategy.md)

次はService Workerの最も重要な機能の1つ、キャッシング機能を学びます。
