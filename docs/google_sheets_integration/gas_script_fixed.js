// ★セキュリティ強化用：以下の文字列を、Reactアプリの .env に設定した VITE_GAS_API_KEY と同じものに変更してください
const EXPECTED_API_KEY = 'my_secure_api_key_2026';

function doGet(e) {
  var providedKey = e.parameter.api_key;
  if (providedKey !== EXPECTED_API_KEY) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'Unauthorized access' })).setMimeType(ContentService.MimeType.JSON);
  }

  var action = e.parameter.action;
  if (action === 'get_all') {
    var data = {
      materials: getSheetData('materials'),
      columns: getSheetData('columns'),
      transactions: getSheetData('transactions'),
      allowed_users: getSheetData('allowed_users'),
      material_types: getSheetData('material_types')
    };
    return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput("Ok");
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    
    // APIキーの検証
    var providedKey = body.api_key;
    if (providedKey !== EXPECTED_API_KEY) {
      return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'Unauthorized access' })).setMimeType(ContentService.MimeType.JSON);
    }

    var action = body.action;
    var payload = body.payload;
    var result = { success: true };

    if (action === 'add_material') {
      appendRow('materials', payload);
    } else if (action === 'import_materials') {
      if (payload && payload.length > 0) {
        bulkAppendRows('materials', payload);
      }
    } else if (action === 'update_material') {
      updateRow('materials', payload.id, payload);
    } else if (action === 'delete_material') {
      deleteRow('materials', payload.id);
    } else if (action === 'add_transaction') {
      appendRow('transactions', payload);
    } else if (action === 'update_columns') {
      replaceSheetData('columns', payload);
    } else if (action === 'update_material_types') {
      replaceSheetData('material_types', payload);
    } else if (action === 'delete_all_materials') {
      deleteAllRows('materials');
      deleteAllRows('transactions');
    }

    return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: error.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}

// ------------------------
// Utility Functions
// ------------------------

function getSheetData(sheetName) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet) return [];
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return []; 
  
  var headers = data[0];
  var result = [];
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      var val = row[j];
      if (val !== "") {
        obj[headers[j]] = val;
      }
    }
    result.push(obj);
  }
  return result;
}

// 新しいカラム（列）が来た場合に、スプレッドシートのヘッダーを自動拡張する関数
function ensureHeaders(sheet, keys) {
  var lastCol = sheet.getLastColumn();
  var headers = [];
  if (lastCol > 0) {
    headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  }
  var newHeaders = [];
  keys.forEach(function(key) {
    if (headers.indexOf(key) === -1) {
      newHeaders.push(key);
    }
  });
  if (newHeaders.length > 0) {
    if (lastCol === 0) {
      sheet.getRange(1, 1, 1, newHeaders.length).setValues([newHeaders]);
      return newHeaders;
    } else {
      sheet.getRange(1, lastCol + 1, 1, newHeaders.length).setValues([newHeaders]);
      return headers.concat(newHeaders);
    }
  }
  return headers;
}

function appendRow(sheetName, obj) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  var headers = ensureHeaders(sheet, Object.keys(obj));
  var row = [];
  for (var i = 0; i < headers.length; i++) {
    row.push(obj[headers[i]] !== undefined ? obj[headers[i]] : '');
  }
  sheet.appendRow(row);
}

// エクセルインポート用：高速に複数行を書き込む処理
function bulkAppendRows(sheetName, items) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  var allKeys = {};
  items.forEach(function(item) {
    Object.keys(item).forEach(function(key) {
      allKeys[key] = true;
    });
  });
  var headers = ensureHeaders(sheet, Object.keys(allKeys));
  
  var rows = [];
  items.forEach(function(item) {
    var row = [];
    for (var i = 0; i < headers.length; i++) {
      row.push(item[headers[i]] !== undefined ? item[headers[i]] : '');
    }
    rows.push(row);
  });
  
  if (rows.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, headers.length).setValues(rows);
  }
}

function updateRow(sheetName, id, obj) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  ensureHeaders(sheet, Object.keys(obj)); // ヘッダーを拡張
  
  // getDataRange().getValues() はヘッダー追加後に再取得する必要あり
  var newData = sheet.getDataRange().getValues();
  var currentHeaders = newData[0];
  var idIndex = currentHeaders.indexOf('id');
  
  for (var i = 1; i < newData.length; i++) {
    if (newData[i][idIndex] === id) {
      var row = [];
      for (var j = 0; j < currentHeaders.length; j++) {
        row.push(obj[currentHeaders[j]] !== undefined ? obj[currentHeaders[j]] : newData[i][j]);
      }
      sheet.getRange(i + 1, 1, 1, currentHeaders.length).setValues([row]);
      break;
    }
  }
}

function deleteRow(sheetName, id) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  var data = sheet.getDataRange().getValues();
  var idIndex = data[0].indexOf('id');
  
  for (var i = 1; i < data.length; i++) {
    if (data[i][idIndex] === id) {
      sheet.deleteRow(i + 1);
      break;
    }
  }
}

function deleteAllRows(sheetName) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet) return;
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.deleteRows(2, lastRow - 1);
  }
}

function replaceSheetData(sheetName, items) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet) return;
  
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).clearContent();
  }
  
  if (!items || items.length === 0) return;
  
  var allKeys = {};
  items.forEach(function(item) {
    Object.keys(item).forEach(function(key) {
      allKeys[key] = true;
    });
  });
  var headers = ensureHeaders(sheet, Object.keys(allKeys));
  
  var rows = [];
  items.forEach(function(item) {
    var row = [];
    headers.forEach(function(h) {
      row.push(item[h] !== undefined ? item[h] : '');
    });
    rows.push(row);
  });
  sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
}

// ------------------------
// 初期設定用関数
// ------------------------
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  
  var sheets = ['materials', 'columns', 'transactions', 'allowed_users', 'material_types'];
  sheets.forEach(function(name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
  });
  
  var matSheet = ss.getSheetByName('materials');
  if (matSheet.getLastRow() === 0) matSheet.appendRow(['id', 'part_number', 'model', 'supplier', 'storage_factory', 'storage_location', 'material_type', 'material', 'unit_price', 'quantity', 'min_stock', 'availability_color', 'created_at']);
  
  var txSheet = ss.getSheetByName('transactions');
  if (txSheet.getLastRow() === 0) txSheet.appendRow(['id', 'material_id', 'type', 'quantity', 'notes', 'date']);
  
  var colSheet = ss.getSheetByName('columns');
  if (colSheet.getLastRow() === 0) colSheet.appendRow(['id', 'label', 'type', 'width', 'visible', 'order']);
  
  var userSheet = ss.getSheetByName('allowed_users');
  if (userSheet.getLastRow() === 0) {
    userSheet.appendRow(['email']);
    userSheet.appendRow(['ご自身のメールアドレスをここに入力してください@gmail.com']);
  }
}
