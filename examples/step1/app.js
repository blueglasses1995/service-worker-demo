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

    const registration = await navigator.serviceWorker.register('/examples/step1/sw.js', {
      scope: '/examples/step1/'
    })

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
    const registration = await navigator.serviceWorker.getRegistration('/examples/step1/')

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

  const registration = await navigator.serviceWorker.getRegistration('/examples/step1/')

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
