import React, { useRef, useState } from 'react';
import { X, Upload, AlertTriangle } from 'lucide-react';
import { useInventoryStore } from '../store/useInventoryStore';
import { importFromExcel } from '../utils/excel';
import type { ColumnDef } from '../types';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({ isOpen, onClose }) => {
  const columns = useInventoryStore(state => state.columns);
  const importData = useInventoryStore(state => state.importData);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [overwrite, setOverwrite] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setError(null);

    importFromExcel(file, columns, async (newColumns: Omit<ColumnDef, 'id' | 'order'>[], newMaterials: Record<string, any>[]) => {
      try {
        await importData(newColumns, newMaterials, overwrite);
        onClose();
      } catch (err: any) {
        setError(err.message || 'インポート中にエラーが発生しました。');
      } finally {
        setIsImporting(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Upload size={24} className="text-brand-primary" />
            インポート
          </h2>
          <button 
            onClick={onClose} 
            disabled={isImporting}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6">
          <p className="text-sm text-gray-600 mb-6">
            ExcelまたはCSVファイルから資材データをインポートします。
          </p>

          <label className="flex items-start gap-3 p-4 bg-gray-50 border border-gray-200 rounded-xl cursor-pointer hover:bg-gray-100 transition-colors mb-6">
            <div className="flex flex-col gap-1 flex-1">
              <span className="font-bold text-gray-900">既存データをすべて上書きする</span>
              <span className="text-xs text-gray-500">
                チェックを入れると、現在の登録データと履歴をすべて削除し、ファイルの内容に置き換えます。
              </span>
            </div>
            <input 
              type="checkbox" 
              checked={overwrite}
              onChange={(e) => setOverwrite(e.target.checked)}
              className="w-5 h-5 mt-0.5 text-red-600 rounded border-gray-300 focus:ring-red-500"
            />
          </label>

          {overwrite && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex gap-3 text-red-800">
              <AlertTriangle className="shrink-0" size={20} />
              <div className="text-sm text-red-700">
                <span className="font-bold">注意:</span> 既存のデータはすべて消去され、復元できなくなります。事前にエクスポートしてバックアップを取ることをお勧めします。
              </div>
            </div>
          )}

          {error && (
            <div className="mb-6 p-3 bg-red-50 text-red-700 text-sm rounded-lg">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3">
            <button
              onClick={onClose}
              disabled={isImporting}
              className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              キャンセル
            </button>
            <button
              onClick={handleImportClick}
              disabled={isImporting}
              className={`flex items-center gap-2 px-6 py-2 text-white rounded-lg font-bold transition-colors shadow-sm disabled:opacity-50 ${
                overwrite ? 'bg-red-600 hover:bg-red-700' : 'bg-brand-primary hover:bg-brand-accent'
              }`}
            >
              {isImporting ? 'インポート中...' : 'ファイルを選択'}
            </button>
            <input 
              ref={fileInputRef}
              type="file" 
              accept=".xlsx, .xls, .csv" 
              className="hidden" 
              onChange={handleFileChange} 
            />
          </div>
        </div>
      </div>
    </div>
  );
};
