function doGet(e) {
  var action = e.parameter.action;
  if (action === 'get_all') {
    var data = {
      materials: getSheetData('materials'),
      columns: getSheetData('columns'),
      transactions: getSheetData('transactions'),
      allowed_users: getSheetData('allowed_users') // ← 許可リストも返すように追加
    };
    return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput("Ok");
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var action = body.action;
    var payload = body.payload;
    var result = { success: true };

    if (action === 'add_material') {
      appendRow('materials', payload);
    } else if (action === 'import_materials') {
      if (payload && payload.length > 0) {
        payload.forEach(function(item) {
          appendRow('materials', item);
        });
      }
    } else if (action === 'update_material') {
      updateRow('materials', payload.id, payload);
    } else if (action === 'delete_material') {
      deleteRow('materials', payload.id);
    } else if (action === 'add_transaction') {
      appendRow('transactions', payload);
    } else if (action === 'update_columns') {
      replaceSheetData('columns', payload);
    } else if (action === 'delete_all_materials') {
      deleteAllRows('materials');
      deleteAllRows('transactions'); // 履歴も消すのが妥当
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

function appendRow(sheetName, obj) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var row = [];
  for (var i = 0; i < headers.length; i++) {
    row.push(obj[headers[i]] !== undefined ? obj[headers[i]] : '');
  }
  sheet.appendRow(row);
}

function updateRow(sheetName, id, obj) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var idIndex = headers.indexOf('id');
  
  for (var i = 1; i < data.length; i++) {
    if (data[i][idIndex] === id) {
      var row = [];
      for (var j = 0; j < headers.length; j++) {
        row.push(obj[headers[j]] !== undefined ? obj[headers[j]] : data[i][j]);
      }
      sheet.getRange(i + 1, 1, 1, headers.length).setValues([row]);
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
    // 2行目以降をすべて削除する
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
  
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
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
// 初期設定用関数（アップデート用）
// ------------------------
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  
  var sheets = ['materials', 'columns', 'transactions', 'allowed_users']; // allowed_usersを追加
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
    userSheet.appendRow(['email', 'role']); // A列にemail, B列にrole
    userSheet.appendRow(['ご自身のメールアドレスをここに入力してください@gmail.com', 'admin']); // サンプル
  }
}
