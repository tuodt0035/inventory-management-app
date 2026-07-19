import React, { useState, useEffect } from 'react';
import { X, ArrowUp, ArrowDown, Plus, Trash2, Save, AlertCircle } from 'lucide-react';
import { useInventoryStore } from '../store/useInventoryStore';
import type { ColumnDef } from '../types';

interface ColumnSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ColumnSettingsModal: React.FC<ColumnSettingsModalProps> = ({ isOpen, onClose }) => {
  const storeColumns = useInventoryStore(state => state.columns);
  const saveAllColumns = useInventoryStore(state => state.saveAllColumns);

  const [localColumns, setLocalColumns] = useState<ColumnDef[]>([]);
  const [newColLabel, setNewColLabel] = useState('');
  const [newColType, setNewColType] = useState<'text' | 'number'>('text');
  
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLocalColumns([...storeColumns].sort((a, b) => a.order - b.order));
      setError(null);
      setNewColLabel('');
    }
  }, [isOpen, storeColumns]);

  if (!isOpen) return null;

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const newCols = [...localColumns];
    [newCols[index - 1], newCols[index]] = [newCols[index], newCols[index - 1]];
    setLocalColumns(newCols);
  };

  const handleMoveDown = (index: number) => {
    if (index === localColumns.length - 1) return;
    const newCols = [...localColumns];
    [newCols[index], newCols[index + 1]] = [newCols[index + 1], newCols[index]];
    setLocalColumns(newCols);
  };

  const handleUpdateColumn = (id: string, data: Partial<ColumnDef>) => {
    setLocalColumns(prev => prev.map(c => c.id === id ? { ...c, ...data } : c));
  };

  const handleDeleteColumn = (id: string) => {
    setLocalColumns(prev => prev.filter(c => c.id !== id));
  };

  const handleAddColumn = () => {
    const trimmed = newColLabel.trim();
    if (!trimmed) return;
    
    const newColumn: ColumnDef = {
      id: `col_${Math.random().toString(36).substring(7)}`,
      label: trimmed,
      type: newColType,
      width: 150,
      visible: true,
      order: localColumns.length + 1
    };
    
    setLocalColumns([...localColumns, newColumn]);
    setNewColLabel('');
  };

  const handleSave = async () => {
    if (localColumns.length === 0) {
      setError('少なくとも1つ以上の項目が必要です。');
      return;
    }

    // 順番を振り直す
    const columnsToSave = localColumns.map((c, index) => ({
      ...c,
      order: index + 1
    }));

    // 変更がない場合はそのまま閉じる
    if (JSON.stringify(columnsToSave) === JSON.stringify(storeColumns)) {
      onClose();
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await saveAllColumns(columnsToSave);
      onClose();
    } catch (err: any) {
      setError(err.message || '保存に失敗しました');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="text-xl font-bold text-gray-900">テーブル項目の設定</h2>
          <button onClick={onClose} disabled={isSaving} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors disabled:opacity-50">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-700 rounded-lg flex items-start gap-2 text-sm border border-red-100">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <div className="space-y-2">
            {localColumns.map((col, index) => (
              <div key={col.id} className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-200 rounded-lg group">
                <div className="flex flex-col gap-1">
                  <button 
                    onClick={() => handleMoveUp(index)} 
                    disabled={index === 0 || isSaving}
                    className="text-gray-400 hover:text-brand-primary disabled:opacity-30 transition-colors"
                  ><ArrowUp size={16} /></button>
                  <button 
                    onClick={() => handleMoveDown(index)} 
                    disabled={index === localColumns.length - 1 || isSaving}
                    className="text-gray-400 hover:text-brand-primary disabled:opacity-30 transition-colors"
                  ><ArrowDown size={16} /></button>
                </div>
                
                <div className="flex-1">
                  <input 
                    type="text" 
                    value={col.label}
                    disabled={isSaving}
                    onChange={(e) => handleUpdateColumn(col.id, { label: e.target.value })}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded focus:ring-brand-primary focus:border-brand-primary sm:text-sm bg-white disabled:bg-gray-100"
                  />
                </div>
                
                <div className="flex items-center gap-2 w-24">
                  <span className="text-xs text-gray-500 bg-gray-200 px-2 py-1 rounded">{col.type}</span>
                </div>

                <div className="flex items-center gap-2 w-24">
                  <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={col.visible}
                      disabled={isSaving}
                      onChange={(e) => handleUpdateColumn(col.id, { visible: e.target.checked })}
                      className="rounded text-brand-primary focus:ring-brand-primary disabled:opacity-50"
                    />
                    表示
                  </label>
                </div>

                <button 
                  onClick={() => handleDeleteColumn(col.id)}
                  disabled={isSaving}
                  className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
                  title="削除"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          
          <div className="mt-8 pt-6 border-t border-gray-200">
            <h3 className="text-sm font-medium text-gray-900 mb-3">新しい項目の追加</h3>
            <div className="flex gap-3">
              <input 
                type="text" 
                placeholder="項目名" 
                value={newColLabel}
                disabled={isSaving}
                onChange={(e) => setNewColLabel(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddColumn()}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-brand-primary focus:border-brand-primary sm:text-sm disabled:bg-gray-100"
              />
              <select 
                value={newColType}
                disabled={isSaving}
                onChange={(e) => setNewColType(e.target.value as 'text' | 'number')}
                className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-brand-primary focus:border-brand-primary sm:text-sm bg-white disabled:bg-gray-100"
              >
                <option value="text">テキスト</option>
                <option value="number">数値</option>
              </select>
              <button 
                onClick={handleAddColumn}
                disabled={!newColLabel.trim() || isSaving}
                className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:bg-gray-400 flex items-center gap-2 text-sm font-medium transition-colors"
              >
                <Plus size={16} /> 追加
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
          <button 
            onClick={onClose}
            disabled={isSaving}
            className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-100 transition-colors disabled:opacity-50"
          >
            キャンセル
          </button>
          <button 
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-2 px-6 py-2 bg-brand-primary text-white rounded-lg font-bold hover:bg-brand-primary/90 transition-colors disabled:opacity-70 shadow-sm"
          >
            {isSaving ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                保存中...
              </>
            ) : (
              <>
                <Save size={18} />
                保存する
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
