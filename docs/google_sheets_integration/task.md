# Google Sheets Integration Tasks

- `[x]` Step 1: スプレッドシートとGASの初期設定（ユーザー様にて実施）
  - `[x]` スプレッドシートとシート（materials, columns, transactions）の作成
  - `[x]` GASスクリプトの貼り付け
  - `[x]` WebアプリとしてのデプロイとURLの取得
- `[x]` Step 2: フロントエンドのAPI通信準備
  - `[x]` 環境変数（`.env`）の設定
  - `[x]` 通信用のAPIサービスクラス（`src/services/api.ts`）の作成
- `[x]` Step 3: `useInventoryStore` の非同期対応
  - `[x]` データ取得処理（GET）の実装
  - `[x]` データ更新処理（POST/PUT/DELETE）の実装
- `[x]` Step 4: UIのローディング対応と最終テスト
  - `[x]` 各種アクション時のローディングUIの追加
  - `[x]` 実機での動作確認
