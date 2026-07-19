# ユーザー権限管理への名前設定機能の追加

編集者を特定しやすくするため、現在のユーザー権限管理（SettingsPage）のメールアドレス・権限（ロール）に加えて「名前」を登録・表示できるようにします。

## User Review Required

以下の変更内容と影響範囲についてご確認ください。

- **影響範囲**:
  - 管理画面（SettingsPage）のユーザー追加・編集UI
  - フロントエンドの状態管理（Zustand: `useInventoryStore`）
  - Firebase Firestore (`allowed_users` コレクションのデータ構造)
- **既存データへの対応**: 
  - 既存のユーザーには名前が設定されていない状態（未定義または空文字）となります。UI上では空欄として表示され、編集時に名前を追加できるようになります。

## Open Questions

> [!IMPORTANT]
> 実装を進める前に、以下の点についてご確認ください。

1. **名前の必須化**: 名前の入力は「必須」としますか？それとも「任意（未入力でも登録可能）」としますか？（現状の計画では任意を想定しています）
2. **名前の活用箇所**: 今回は「設定画面のユーザー一覧」への追加がメインですが、将来的にトランザクション（入出庫）履歴の「編集者」欄にもこの名前を表示する予定でしょうか？（今回の実装でFirestoreに名前が保存されるため、後日の対応が容易になります）

## Proposed Changes

### Frontend Store & API

#### [MODIFY] [useInventoryStore.ts](file:///c:/Users/t_u/.gemini/antigravity/scratch/inventory_management_app/src/store/useInventoryStore.ts)
- `AllowedUser` インターフェースに `name?: string;` を追加。
- `updateAllowedUsers` の引数および状態更新処理に `name` を含めるよう修正。

#### [MODIFY] [api.ts](file:///c:/Users/t_u/.gemini/antigravity/scratch/inventory_management_app/src/services/api.ts)
- `updateAllowedUsers` メソッド内で Firestore の `allowed_users` コレクションに書き込むデータに `name: u.name || ''` を追加。

### UI Components

#### [MODIFY] [SettingsPage.tsx](file:///c:/Users/t_u/.gemini/antigravity/scratch/inventory_management_app/src/components/SettingsPage.tsx)
- `users` のローカルステートの型定義に `name?: string` を追加。
- `handleAddUser` 実行時の初期値に `name: ''` を追加。
- ユーザー一覧の各行（UI）に「名前」を入力するテキストフィールド (`<input type="text" />`) を追加。

## Verification Plan

### Manual Verification
1. ローカルサーバー (`npm run dev`) を起動。
2. 管理者（Admin）ユーザーで設定画面を開く。
3. ユーザー権限管理のセクションに「名前」入力フィールドが表示されていることを確認。
4. 既存ユーザーに名前を追加、または新規ユーザー（メール、名前、権限）を追加して「保存する」を実行。
5. リロードしても設定した名前が正しくFirestoreから取得・表示されることを確認。
