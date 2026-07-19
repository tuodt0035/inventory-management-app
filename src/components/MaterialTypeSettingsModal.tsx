import React, { useState, useEffect } from 'react';
import { X, ArrowUp, ArrowDown, Plus, Trash2, Save, AlertCircle } from 'lucide-react';
import { useInventoryStore } from '../store/useInventoryStore';

interface MaterialTypeSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MaterialTypeSettingsModal: React.FC<MaterialTypeSettingsModalProps> = ({ isOpen, onClose }) => {
  const storeMaterialTypes = useInventoryStore(state => state.materialTypes);
  const updateMaterialTypes = useInventoryStore(state => state.updateMaterialTypes);
  
  const [types, setTypes] = useState<string[]>([]);
  const [newTypeName, setNewTypeName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTypes([...storeMaterialTypes]);
      setError(null);
      setNewTypeName('');
    }
  }, [isOpen, storeMaterialTypes]);

  if (!isOpen) return null;

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const newTypes = [...types];
    [newTypes[index - 1], newTypes[index]] = [newTypes[index], newTypes[index - 1]];
    setTypes(newTypes);
  };

  const handleMoveDown = (index: number) => {
    if (index === types.length - 1) return;
    const newTypes = [...types];
    [newTypes[index], newTypes[index + 1]] = [newTypes[index + 1], newTypes[index]];
    setTypes(newTypes);
  };

  const handleAddType = () => {
    const trimmed = newTypeName.trim();
    if (!trimmed) return;
    if (types.includes(trimmed) || trimmed === '全て') {
      setError('既に存在する名前、または使用できない名前です。');
      return;
    }
    setTypes([...types, trimmed]);
    setNewTypeName('');
    setError(null);
  };

  const handleDeleteType = (index: number) => {
    const newTypes = [...types];
    newTypes.splice(index, 1);
    setTypes(newTypes);
  };

  const handleUpdateTypeName = (index: number, newName: string) => {
    const newTypes = [...types];
    newTypes[index] = newName;
    setTypes(newTypes);
  };

  const handleSave = async () => {
    // 変更があるかどうか簡単にチェック
    const isChanged = JSON.stringify(types) !== JSON.stringify(storeMaterialTypes);
    if (!isChanged) {
      onClose();
      return;
    }

    // 空白などを除外
    const validTypes = types.map(t => t.trim()).filter(t => t !== '');
    if (validTypes.length === 0) {
      setError('少なくとも1つ以上の資材タイプが必要です。');
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await updateMaterialTypes(validTypes);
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
          <h2 className="text-xl font-bold text-gray-900">資材タイプの管理</h2>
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
            {types.map((type, index) => (
              <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-200 rounded-lg group">
                <div className="flex flex-col gap-1">
                  <button 
                    onClick={() => handleMoveUp(index)} 
                    disabled={index === 0 || isSaving}
                    className="text-gray-400 hover:text-brand-primary disabled:opacity-30 transition-colors"
                  ><ArrowUp size={16} /></button>
                  <button 
                    onClick={() => handleMoveDown(index)} 
                    disabled={index === types.length - 1 || isSaving}
                    className="text-gray-400 hover:text-brand-primary disabled:opacity-30 transition-colors"
                  ><ArrowDown size={16} /></button>
                </div>
                
                <div className="flex-1">
                  <input 
                    type="text" 
                    value={type}
                    disabled={isSaving}
                    onChange={(e) => handleUpdateTypeName(index, e.target.value)}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded focus:ring-brand-primary focus:border-brand-primary sm:text-sm bg-white disabled:bg-gray-100"
                  />
                </div>
                
                <button 
                  onClick={() => handleDeleteType(index)}
                  disabled={isSaving}
                  className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
                  title="削除"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-4 border-t border-gray-100 flex items-center gap-2">
            <input 
              type="text" 
              value={newTypeName}
              onChange={(e) => setNewTypeName(e.target.value)}
              placeholder="新しい資材タイプを追加"
              disabled={isSaving}
              onKeyDown={(e) => e.key === 'Enter' && handleAddType()}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-brand-primary focus:border-brand-primary disabled:bg-gray-100"
            />
            <button 
              onClick={handleAddType}
              disabled={!newTypeName.trim() || isSaving}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors disabled:bg-gray-400 font-medium"
            >
              <Plus size={18} />
              追加
            </button>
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
