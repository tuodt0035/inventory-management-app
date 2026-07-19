# 共通パスワード認証の実装タスク

- `[x]` Step 1: パスワードの設定
  - `[x]` `.env` に `VITE_APP_MASTER_PASSWORD` を追加する
- `[x]` Step 2: パスワード入力画面の作成
  - `[x]` `src/components/PasswordPrompt.tsx` を新規作成する
  - `[x]` UIとバリデーションを実装する
- `[x]` Step 3: ルーティングとセッション管理の追加
  - `[x]` `App.tsx` で `isPasswordVerified` の状態（`sessionStorage`連動）を管理する
  - `[x]` 許可リスト検証後、未認証ならパスワード画面を表示するよう変更する
- `[x]` Step 4: 動作検証
  - `[x]` Devサーバーを再起動して動作を確認する
