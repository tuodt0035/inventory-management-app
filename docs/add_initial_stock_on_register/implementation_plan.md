# 新規資材登録時の初期入庫数入力機能の追加

## ゴール

新規資材を登録する際、同時に「初期入庫数」を入力できるようにし、登録と同時に在庫が反映されるようにします。これにより、資材登録後に改めて入庫処理を行う手間を省きます。

## User Review Required

> [!IMPORTANT]
> 以下の実装方針で進めて問題ないかご確認ください。

1. **対象画面**: 「新規資材登録」モーダル（編集時は表示しません）。
2. **動作**: 
   - フォームの末尾に「初期入庫数」および「初期Lot No.（任意）」の入力欄を追加します。
   - 登録時、初期入庫数が入力されていれば、資材データの作成と同時に「入庫履歴（トランザクション）」が自動的に作成され、在庫数に反映されます。

## Open Questions

> [!WARNING]
> 実装前に以下の点についてご確認ください。

1. **Lot No.の入力**: 初期入庫数を入力する際、合わせて「Lot No.（製造番号など）」も入力できた方が良いでしょうか？（通常の入庫処理ではLot No.を入力できるため、今回も追加する想定でいます）
2. **必須化について**: 「初期入庫数」は任意項目（未入力の場合は0として登録のみ行う）とする想定ですが、それでよろしいでしょうか？

## Proposed Changes

### UI Components

#### [MODIFY] [MaterialModal.tsx](file:///c:/Users/t_u/.gemini/antigravity/scratch/inventory_management_app/src/components/MaterialModal.tsx)
- `isEdit` が `false`（新規登録時）の場合にのみ表示される「初期入庫数」フィールド（`type="number"`）を追加します。
- 合わせて、「初期Lot No.」フィールドを追加します。
- フォームデータに `initial_stock`, `initial_serial_number` として保持し、送信時に含めます。

### State Management

#### [MODIFY] [useInventoryStore.ts](file:///c:/Users/t_u/.gemini/antigravity/scratch/inventory_management_app/src/store/useInventoryStore.ts)
- `addMaterial` メソッドを修正します。
- 受け取ったデータの中に `initial_stock` が存在し、0より大きい場合、資材の登録（`api.addMaterial`）を行った直後に `addTransaction` メソッドを呼び出し、「入庫（IN）」のトランザクションを自動生成します。
- データベース保存用のオブジェクトからは、`initial_stock` と `initial_serial_number` を除外して保存します。

## Verification Plan

### Manual Verification
1. ローカルサーバー (`npm run dev`) を起動。
2. 「新規資材登録」ボタンをクリック。
3. 「初期入庫数」と「初期Lot No.」の入力欄が表示されていることを確認。
4. 資材情報と初期入庫数（例: 10）、Lot No.を入力して「登録する」をクリック。
5. 一覧画面で、登録した資材の在庫数が「10」になっていることを確認。
6. 対象資材の入出庫履歴に、「初期入庫」としてトランザクションが記録されていること、およびLot No.が正しく反映されていることを確認。
