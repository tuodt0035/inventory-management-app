import * as XLSX from 'xlsx';
import type { Material, ColumnDef } from '../types';

export const exportToExcel = (data: Material[], columns: ColumnDef[], fileName = 'inventory') => {
  // Export only visible columns except status/calculated if needed, or maybe all columns.
  // We'll export all text/number columns that are visible, sorted by order.
  const exportColumns = columns
    .filter(c => c.type !== 'status' && c.visible)
    .sort((a, b) => a.order - b.order);

  const worksheetData = data.map(item => {
    const row: Record<string, any> = {};
    exportColumns.forEach(col => {
      if (col.id === 'total_price') {
        row[col.label] = (item.unit_price || 0) * (item.quantity || 0);
      } else {
        row[col.label] = item[col.id];
      }
    });
    return row;
  });

  const worksheet = XLSX.utils.json_to_sheet(worksheetData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Inventory');

  XLSX.writeFile(workbook, `${fileName}_${new Date().toLocaleDateString().replace(/\//g, '-')}.xlsx`);
};

export const importFromExcel = (
  file: File,
  currentColumns: ColumnDef[],
  onSuccess: (newColumns: Omit<ColumnDef, 'id' | 'order'>[], newMaterials: Record<string, any>[]) => void
) => {
  const reader = new FileReader();
  reader.onload = (e) => {
    const data = new Uint8Array(e.target?.result as ArrayBuffer);
    const workbook = XLSX.read(data, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    
    // Parse as array of objects
    const jsonData = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet);
    
    if (jsonData.length === 0) return;

    // Get headers from the first row object keys
    const headers = Object.keys(jsonData[0]);
    
    const newColumnsToAdd: Omit<ColumnDef, 'id' | 'order'>[] = [];
    const columnMap: Record<string, string> = {}; // map header label to column id (or a temporary new id)

    headers.forEach(header => {
      const existingCol = currentColumns.find(c => c.label === header);
      if (existingCol) {
        columnMap[header] = existingCol.id;
      } else {
        // Create new column def temporarily
        const tempId = `new_col_${Math.random().toString(36).substring(7)}`;
        columnMap[header] = tempId;
        
        // Guess type from first row value
        const firstVal = jsonData[0][header];
        const type = typeof firstVal === 'number' ? 'number' : 'text';

        newColumnsToAdd.push({
          label: header,
          type,
          width: 150,
          visible: true, // add it but maybe the user wants it hidden? default visible is fine
          // @ts-ignore
          _tempId: tempId
        });
      }
    });

    const newMaterials = jsonData.map(row => {
      const material: Record<string, any> = {};
      headers.forEach(header => {
        const colId = columnMap[header];
        material[colId] = row[header];
      });
      return material;
    });

    onSuccess(newColumnsToAdd, newMaterials);
  };
  reader.readAsArrayBuffer(file);
};
