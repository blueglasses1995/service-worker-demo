# Service Worker 全体像と技術的原理

## 📋 目次
- [Service Workerとは](#service-workerとは)
- [機能全体像](#機能全体像)
- [技術的原理](#技術的原理)
- [ブラウザサポート](#ブラウザサポート)

## Service Workerとは

Service Workerは、Webアプリケーションとネットワークの間に位置するプログラマブルなプロキシです。ブラウザのバックグラウンドで動作し、Webページとは独立したライフサイクルを持ちます。

### 基本的な特徴

- **バックグラウンド実行**: Webページが閉じられていても動作可能
- **プロキシとして機能**: ネットワークリクエストをインターセプトして制御
- **イベント駆動**: 必要な時だけ起動し、不要時は停止
- **HTTPSが必須**: セキュリティ上の理由から、HTTPS環境（またはlocalhost）でのみ動作

## 機能全体像

Service Workerが提供する主要機能：

### 1. リソースキャッシング
ネットワークリクエストをインターセプトし、レスポンスをキャッシュに保存・取得します。

**主な用途:**
- 静的アセット（HTML、CSS、JS、画像）のキャッシュ
- APIレスポンスのキャッシュ
- 高速なページ読み込み

### 2. オフライン対応
ネットワーク接続がない状態でもアプリケーションを動作させます。

**主な用途:**
- オフライン時のページ表示
- キャッシュされたコンテンツの提供
- オフラインフォールバックページ

### 3. バックグラウンド同期
オフライン時に失敗したリクエストを、接続復帰時に自動的に再送信します。

**主な用途:**
- フォーム送信の確実な実行
- データの確実な保存
- チャットメッセージの送信

### 4. プッシュ通知
サーバーからのプッシュメッセージを受信し、ユーザーに通知を表示します。

**主な用途:**
- リアルタイム通知
- ユーザーエンゲージメントの向上
- 重要な更新の通知

### 5. キャッシュ戦略
様々なキャッシング戦略を実装し、パフォーマンスと鮮度のバランスを取ります。

**主な戦略:**
- Cache First: キャッシュ優先
- Network First: ネットワーク優先
- Cache Only: キャッシュのみ
- Network Only: ネットワークのみ
- Stale While Revalidate: 古いキャッシュを返しつつ更新

## 技術的原理

### アーキテクチャ

```
┌─────────────────┐
│   Webページ     │
│   (Main Thread) │
└────────┬────────┘
         │ register()
         ▼
┌─────────────────┐     fetch event      ┌──────────────┐
│ Service Worker  │◄─────────────────────┤   Browser    │
│   (Worker Thread)│                      │   (Network)  │
└────────┬────────┘                      └──────────────┘
         │
         ▼
┌─────────────────┐
│  Cache Storage  │
│  (永続化データ) │
└─────────────────┘
```

### ライフサイクル

Service Workerは以下の明確なライフサイクルを持ちます：

#### 1. **Registration（登録）**
```javascript
navigator.serviceWorker.register('/service-worker.js')
```
- メインスレッドからService Workerスクリプトを登録
- ブラウザがスクリプトをダウンロードして解析

#### 2. **Installation（インストール）**
```javascript
self.addEventListener('install', event => {
  // 初期キャッシュのセットアップ
})
```
- Service Workerが初めて登録された時、または更新された時に発火
- 通常、静的アセットをキャッシュするタイミング
- `event.waitUntil()` で非同期処理の完了を待つ

#### 3. **Waiting（待機）**
- 既存のService Workerがアクティブな場合、新しいService Workerは待機状態に
- `skipWaiting()` で即座にアクティベーションも可能

#### 4. **Activation（アクティベーション）**
```javascript
self.addEventListener('activate', event => {
  // 古いキャッシュのクリーンアップ
})
```
- 古いService Workerが制御しているページがすべて閉じられた後に発火
- 通常、古いキャッシュを削除するタイミング
- `clients.claim()` で即座に制御を取得可能

#### 5. **Fetch Interception（フェッチインターセプション）**
```javascript
self.addEventListener('fetch', event => {
  // リクエストをインターセプトして処理
})
```
- アクティブ後、すべてのネットワークリクエストをインターセプト可能
- キャッシュ戦略を実装するメインのイベント

#### 6. **Termination（終了）**
- 使用されていない時は自動的に終了してリソースを解放
- 次のイベント発生時に自動的に再起動

### スレッドモデル

Service Workerは**Worker Thread**で動作し、メインスレッドとは分離されています。

**制約:**
- DOMへの直接アクセス不可
- `window`オブジェクトへのアクセス不可
- 同期的なAPIの使用不可（localStorage など）

**利用可能:**
- `fetch()` API
- Cache API
- IndexedDB
- `postMessage()` によるメインスレッドとの通信

### スコープの概念

Service Workerは**スコープ**を持ち、制御できるページの範囲が決まります。

```javascript
// /app/ 配下のページのみ制御
navigator.serviceWorker.register('/service-worker.js', {
  scope: '/app/'
})
```

**ルール:**
- デフォルトスコープはService Workerスクリプトの場所
- より深い階層のページのみ制御可能
- スコープ外のページは制御できない

### 更新メカニズム

Service Workerは以下の場合に更新チェックされます：

1. **ページナビゲーション時**: スコープ内のページに移動時
2. **プッシュイベント時**: プッシュ通知を受信時
3. **24時間ごと**: 定期的な更新チェック
4. **手動更新**: `registration.update()` 呼び出し時

**バイトディフ比較:**
- ブラウザがService Workerスクリプトを再ダウンロード
- 1バイトでも違いがあれば新しいService Workerとして扱う
- インポートされたスクリプトも比較対象

### セキュリティモデル

**HTTPSが必須の理由:**
- Service WorkerはMITM（中間者攻撃）の可能性がある強力な機能
- ネットワークリクエストを完全に制御できる
- 悪意のあるコードによる改ざんを防ぐためHTTPSが必須

**例外:**
- `localhost` は開発目的で許可
- `127.0.0.1` も同様に許可

### Cache Storage API

Service Workerは専用の永続的ストレージを使用します。

```javascript
// キャッシュへの保存
caches.open('v1').then(cache => {
  cache.add('/index.html')
})

// キャッシュからの取得
caches.match('/index.html').then(response => {
  return response || fetch('/index.html')
})
```

**特徴:**
- オリジンごとに独立したストレージ
- Request/Responseオブジェクトをペアで保存
- ストレージクォータの対象
- 開発者ツールから確認・削除可能

### イベント駆動モデル

Service Workerはイベントに応答して動作します。

**主要イベント:**
- `install`: インストール時
- `activate`: アクティベーション時
- `fetch`: ネットワークリクエスト時
- `push`: プッシュメッセージ受信時
- `sync`: バックグラウンド同期時
- `message`: メッセージ受信時

**event.waitUntil():**
```javascript
self.addEventListener('install', event => {
  event.waitUntil(
    // この Promise が解決されるまでインストール完了を待つ
    caches.open('v1').then(cache => cache.addAll(['/index.html']))
  )
})
```

### event.respondWith()

`fetch`イベントでカスタムレスポンスを返します。

```javascript
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(response => response || fetch(event.request))
  )
})
```

## ブラウザサポート

### 対応ブラウザ

| ブラウザ | サポート開始バージョン |
|---------|---------------------|
| Chrome  | 40+ (2015年)        |
| Firefox | 44+ (2016年)        |
| Safari  | 11.1+ (2018年)      |
| Edge    | 17+ (2017年)        |
| Opera   | 27+ (2015年)        |

### 機能検出

```javascript
if ('serviceWorker' in navigator) {
  // Service Worker サポートあり
  navigator.serviceWorker.register('/service-worker.js')
} else {
  // フォールバック処理
  console.log('Service Worker not supported')
}
```

## まとめ

Service Workerの技術的原理を理解するポイント：

1. **独立したスレッド**: メインスレッドとは分離されたWorker Threadで動作
2. **イベント駆動**: 必要な時だけ起動する効率的な設計
3. **明確なライフサイクル**: 登録→インストール→待機→アクティベーション
4. **プロキシとしての役割**: ネットワークリクエストを制御
5. **セキュリティ重視**: HTTPSが必須
6. **スコープによる制御範囲**: 階層構造で管理

次は [Step 1: 基本的なService Worker登録とライフサイクル](01-basic-registration.md) に進みましょう。
