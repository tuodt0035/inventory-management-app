# 指定時間のGoogle Drive自動バックアップ 設定ガイド

毎日別ファイルとしてCSV形式でGoogle Driveに追加していくための設定手順です。
以下の手順に沿って、1度だけ初期設定を行ってください。

## ステップ1: Firebaseでのバックアップ専用アカウント作成
安全にデータを取得するため、バックアップ専用の「架空のユーザー」を作成します。

1. [Firebase Console](https://console.firebase.google.com/) を開き、プロジェクト「`inventory-app-64303`」を選択します。
2. 左側メニューの **[Authentication]** ＞ **[Users]** タブを開きます。
3. **[ユーザーを追加]** ボタンをクリックし、以下を入力して作成します。
   - **メールアドレス**: `backup@inventory.local` （などの任意のダミーアドレス）
   - **パスワード**: 任意の強力なパスワード（※後で使いますのでメモしてください）
4. アプリを開き（[https://inventory-app-64303.web.app](https://inventory-app-64303.web.app)）、**アプリの画面上**から上記のメールアドレス（`backup@inventory.local`）を「閲覧者」としてユーザー登録します。
   （※これを行わないと、セキュリティルールでデータの読み取りが弾かれます）

## ステップ2: Google Apps Script (GAS) の作成

1. ご自身の [Google Drive](https://drive.google.com/) を開きます。
2. 左上の **[＋新規]** ＞ **[その他]** ＞ **[Google Apps Script]** をクリックします。
3. 左上の「無題のプロジェクト」をクリックし、「在庫管理バックアップ」など分かりやすい名前に変更します。
4. エディタに最初から書かれている `function myFunction() { ... }` をすべて消し、**以下のコードをコピーして貼り付けます**。

```javascript
const CONFIG = {
  FIREBASE_API_KEY: 'AIzaSyCn6yu3ueDGlyUeGDaMoBcakwioYi0f_tA',
  PROJECT_ID: 'inventory-app-64303',
  EMAIL: 'backup@inventory.local',
  PASSWORD: 'YOUR_PASSWORD',
  DRIVE_FOLDER_ID: '19uebU_mNojNsDUU_uOaU8QuxOlB7jNzo', // 指定されたバックアップフォルダID
};

// アプリケーションのデフォルトカラム（設定が取れなかった場合の予備）
const DEFAULT_COLUMNS = [
  { id: 'order_alert', label: '発注アラート', order: 1 },
  { id: 'part_number', label: 'ID', order: 2 },
  { id: 'model', label: '型式', order: 3 },
  { id: 'size', label: 'サイズ', order: 4 },
  { id: 'supplier', label: 'サプライヤー', order: 5 },
  { id: 'storage_factory', label: '保管工場', order: 6 },
  { id: 'storage_location', label: '保管場所', order: 7 },
  { id: 'material_type', label: '資材タイプ', order: 8 },
  { id: 'material', label: '材質', order: 9 },
  { id: 'unit_price', label: '単価', order: 10 },
  { id: 'quantity', label: '現在在庫数', order: 11 },
  { id: 'total_price', label: '在庫金額', order: 12 },
  { id: 'min_stock', label: '最低在庫数', order: 13 },
  { id: 'notes', label: '備考', order: 14 },
  { id: 'last_transaction', label: '入出庫日_数量', order: 15 },
  { id: 'order_unit', label: '発注単位', order: 16 },
  { id: 'lead_time', label: '納期(日)', order: 17 },
  { id: 'transaction_person', label: '入出庫者', order: 18 },
  { id: 'drawing_photo', label: '簡易図/写真', order: 19 },
  { id: 'bond', label: 'ボンド', order: 20 },
  { id: 'diameter', label: '径', order: 21 },
  { id: 'width', label: '砥石巾', order: 22 },
  { id: 'hole_diameter', label: '穴径', order: 23 },
  { id: 'total_stock_unused', label: '在庫総数(未使用)', order: 24 },
  { id: 'in_use_count', label: '使用中数', order: 25 },
  { id: 'ordering_amount', label: '現在発注中/納品枚数', order: 26 },
  { id: 'availability_color', label: '入手性状況(カラー)', order: 27 }
];

function runDailyBackup() {
  const token = authenticate();
  if (!token) return;
  const dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");

  // カラム定義の取得（表示順やラベル名の同期のため）
  const configDoc = fetchDocument('config/columns', token);
  let columns = DEFAULT_COLUMNS;
  if (configDoc && configDoc.fields && configDoc.fields.columns) {
    const parsedColumns = parseFirestoreValue(configDoc.fields.columns);
    if (Array.isArray(parsedColumns) && parsedColumns.length > 0) {
      columns = parsedColumns;
    }
  }

  // 1. 資材データのバックアップ
  const materials = fetchCollection('materials', token);
  if (materials.length > 0) {
    const csv = createMaterialsCSV(materials, columns);
    saveToDrive(`バックアップ_資材_${dateStr}.csv`, csv);
  }

  // 2. 入出庫履歴のバックアップ
  const transactions = fetchCollection('transactions', token);
  if (transactions.length > 0) {
    const csv = convertToCSV(transactions);
    saveToDrive(`バックアップ_履歴_${dateStr}.csv`, csv);
  }
}

function authenticate() {
  const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${CONFIG.FIREBASE_API_KEY}`;
  const payload = { email: CONFIG.EMAIL, password: CONFIG.PASSWORD, returnSecureToken: true };
  const options = { method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true };
  const res = UrlFetchApp.fetch(url, options);
  const data = JSON.parse(res.getContentText());
  if (data.error) { Logger.log('認証エラー: ' + data.error.message); return null; }
  return data.idToken;
}

function fetchDocument(path, token) {
  const url = `https://firestore.googleapis.com/v1/projects/${CONFIG.PROJECT_ID}/databases/(default)/documents/${path}`;
  const options = { method: 'get', headers: { 'Authorization': `Bearer ${token}` }, muteHttpExceptions: true };
  const res = UrlFetchApp.fetch(url, options);
  if (res.getResponseCode() !== 200) return null;
  return JSON.parse(res.getContentText());
}

function fetchCollection(collectionName, token) {
  let allDocuments = [];
  let nextPageToken = null;
  do {
    let url = `https://firestore.googleapis.com/v1/projects/${CONFIG.PROJECT_ID}/databases/(default)/documents/${collectionName}?pageSize=300`;
    if (nextPageToken) url += `&pageToken=${nextPageToken}`;
    const options = { method: 'get', headers: { 'Authorization': `Bearer ${token}` }, muteHttpExceptions: true };
    const res = UrlFetchApp.fetch(url, options);
    const data = JSON.parse(res.getContentText());
    if (data.error) { Logger.log(`取得エラー (${collectionName}): ` + data.error.message); break; }
    if (data.documents) {
      data.documents.forEach(doc => allDocuments.push(parseFirestoreDocument(doc.fields)));
    }
    nextPageToken = data.nextPageToken;
  } while (nextPageToken);
  return allDocuments;
}

function parseFirestoreValue(valueObj) {
  if (!valueObj) return null;
  const type = Object.keys(valueObj)[0];
  const val = valueObj[type];
  if (type === 'integerValue') return parseInt(val, 10);
  if (type === 'doubleValue') return parseFloat(val);
  if (type === 'booleanValue') return val;
  if (type === 'arrayValue') return (val.values || []).map(parseFirestoreValue);
  if (type === 'mapValue') return parseFirestoreDocument(val.fields);
  if (type === 'timestampValue' || type === 'nullValue') return val;
  return val; // stringValue, etc.
}

function parseFirestoreDocument(fields) {
  if (!fields) return {};
  const result = {};
  for (const key in fields) {
    result[key] = parseFirestoreValue(fields[key]);
  }
  return result;
}

function createMaterialsCSV(materials, columns) {
  const sortedColumns = [...columns].sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  const headers = sortedColumns.map(c => c.label);
  
  const rows = materials.map(m => {
    return sortedColumns.map(col => {
      let val = '';
      if (col.id === 'total_price') {
        const unit = Number(m.unit_price) || 0;
        const qty = Number(m.quantity) || 0;
        val = unit * qty;
      } else {
        val = m[col.id];
      }
      if (val === undefined || val === null) val = '';
      if (typeof val === 'string') {
        val = val.replace(/"/g, '""');
        if (val.search(/("|,|\n)/g) >= 0) val = `"${val}"`;
      }
      return val;
    }).join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

function convertToCSV(objArray) {
  if (objArray.length === 0) return '';
  const allKeys = new Set();
  objArray.forEach(obj => Object.keys(obj).forEach(k => allKeys.add(k)));
  const headers = Array.from(allKeys);
  const rows = objArray.map(obj => {
    return headers.map(header => {
      let val = obj[header] === undefined || obj[header] === null ? '' : obj[header];
      if (typeof val === 'string') {
        val = val.replace(/"/g, '""');
        if (val.search(/("|,|\n)/g) >= 0) val = `"${val}"`;
      }
      return val;
    }).join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

function saveToDrive(filename, content) {
  const bom = "\uFEFF"; // UTF-8 with BOM for Excel
  const blob = Utilities.newBlob(bom + content, MimeType.CSV, filename);
  let folder = DriveApp.getRootFolder();
  if (CONFIG.DRIVE_FOLDER_ID) {
    try { folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID); } catch(e) {}
  }
  folder.createFile(blob);
}
```

5. コード上部の `PASSWORD: 'YOUR_PASSWORD'` の部分を、ステップ1で設定したパスワードに書き換えます。
6. 上部のフロッピーディスクのアイコン（プロジェクトを保存）をクリックして保存します。

## ステップ3: 動作テスト（初回認証）
1. コードの上部にある関数を選択するプルダウンから `runDailyBackup` を選びます。
2. その右にある **[実行]** ボタンをクリックします。
3. 初回実行時のみ、「**承認が必要です**」という画面が出ます。
   - [権限を確認] ＞ ご自身のアカウントを選択 ＞ 左下の「詳細」＞ 「（安全ではないページ）に移動」 ＞ [許可] の順にクリックして承認してください。
4. 実行ログにエラーが出ず、「実行完了」となれば成功です。
5. Google Driveのマイドライブに、`バックアップ_資材_日付.csv` と `バックアップ_履歴_日付.csv` が作成されていることを確認してください。（※Excel等で文字化けしないようBOM付きUTF-8になっています）

## ステップ4: 自動実行タイマー（トリガー）の設定
1. GASの画面左側にある**時計のアイコン（トリガー）**をクリックします。
2. 右下の **[＋トリガーを追加]** をクリックします。
3. 以下の設定にして、[保存] をクリックします。
   - **実行する関数**: `runDailyBackup`
   - **イベントのソース**: `時間主導型`
   - **時間ベースのトリガーのタイプ**: `日付ベースのタイマー`
   - **時刻を選択**: `午後 3時～午後 4時` （お好きな時間帯を選択してください）

---
以上で設定は完了です！以降は毎日、指定された時間帯に自動でバックアップファイルが追加されていきます。
