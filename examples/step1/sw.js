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
