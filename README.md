# Service Worker カリキュラム

このリポジトリは、Service Workerを段階的に学習するためのカリキュラムです。

## 📚 カリキュラムの構成

### 基礎編
- [00. Service Worker 全体像と技術的原理](docs/00-overview.md)

### ステップバイステップ学習
- [Step 1: 基本的なService Worker登録とライフサイクル](docs/01-basic-registration.md)
- [Step 2: キャッシング戦略（Cache First）](docs/02-caching-strategy.md)
- [Step 3: ネットワーク戦略とフォールバック](docs/03-network-strategies.md)
- [Step 4: オフライン機能の実装](docs/04-offline-functionality.md)
- [Step 5: バックグラウンド同期](docs/05-background-sync.md)
- [Step 6: プッシュ通知](docs/06-push-notifications.md)

## 🎯 学習の進め方

1. **全体像の理解**: まず `docs/00-overview.md` でService Workerの全体像と技術的原理を理解
2. **段階的学習**: Step 1から順番に、一度に1つの機能を学習
3. **実装練習**: 各ステップの `examples/` ディレクトリにある実装例で実際に試す
4. **理解を深める**: 各ステップでメリット・デメリット・ユースケースを確認

## ⚠️ 前提条件

- HTML、CSS、JavaScriptの基礎知識
- HTTPSまたはlocalhostでの動作環境（Service WorkerはHTTPSが必須）
- モダンブラウザ（Chrome、Firefox、Safari、Edgeなど）

## 🚀 はじめ方

```bash
# ローカルサーバーを起動（例：Python）
python -m http.server 8000

# または Node.js の http-server
npx http-server -p 8000
```

ブラウザで `http://localhost:8000` にアクセスして各ステップの例を試してください。

## 📖 各ステップの内容

各ステップには以下の情報が含まれています：

- **メリット**: その機能を使うことで得られる利点
- **デメリット**: 注意すべき点や制約
- **技術的原理**: 内部でどのように動作しているか
- **ユースケース**: 実際の使用場面
- **実装例**: 動作するコード例

## 🤝 貢献

このカリキュラムへの改善提案は歓迎します。
