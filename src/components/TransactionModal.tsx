import React, { useState, useEffect } from 'react';
import { X, Tag } from 'lucide-react';
import { useInventoryStore } from '../store/useInventoryStore';
import { TransactionType } from '../types';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  materialId: string | null;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({ isOpen, onClose, materialId }) => {
  const materials = useInventoryStore(state => state.materials);
  const addTransaction = useInventoryStore(state => state.addTransaction);

  const [type, setType] = useState<TransactionType>(TransactionType.IN);
  const [quantity, setQuantity] = useState<number>(1);
  const [notes, setNotes] = useState('');
  const [inSerialStr, setInSerialStr] = useState('');
  const [outSerials, setOutSerials] = useState<string[]>([]);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setType(TransactionType.IN);
      setQuantity(1);
      setNotes('');
      setInSerialStr('');
      setOutSerials([]);
    }
  }, [isOpen, materialId]);

  if (!isOpen || !materialId) return null;

  const targetMaterial = materials.find(m => m.id === materialId);
  if (!targetMaterial) return null;

  const activeSerialsStr = targetMaterial.active_serial_numbers || '';
  const availableSerials = activeSerialsStr ? activeSerialsStr.split(',').map(s => s.trim()).filter(s => s) : [];

  const handleOutSerialToggle = (serial: string) => {
    setOutSerials(prev => 
      prev.includes(serial) ? prev.filter(s => s !== serial) : [...prev, serial]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quantity <= 0 && type !== TransactionType.ADJUSTMENT) {
      alert('数量は1以上を入力してください。');
      return;
    }
    if (type === TransactionType.OUT && targetMaterial.quantity < quantity) {
      alert('現在庫数を超える出庫はできません。');
      return;
    }
    
    let finalSerialStr = '';
    if (type === TransactionType.IN) {
      finalSerialStr = inSerialStr;
    } else if (type === TransactionType.OUT) {
      if (outSerials.length > quantity) {
        alert(`数量(${quantity})を超えるLot No.(${outSerials.length}個)は選択できません。`);
        return;
      }
      finalSerialStr = outSerials.join(', ');
    }

    addTransaction(materialId, type, quantity, notes, finalSerialStr);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md animate-fade-in flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-6 border-b border-gray-200 shrink-0">
          <h2 className="text-xl font-bold text-gray-900">入出庫処理</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X size={24} />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto flex-1">
          <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="text-sm text-gray-500 mb-1">対象アイテム</div>
            <div className="font-medium text-gray-900">{targetMaterial.part_number} - {targetMaterial.material}</div>
            <div className="text-sm mt-2 text-gray-600 flex justify-between items-center">
              <span>現在庫: <span className="font-bold text-brand-primary text-lg">{targetMaterial.quantity}</span></span>
              {availableSerials.length > 0 && (
                <span className="flex items-center gap-1 text-xs text-brand-accent bg-brand-accent/10 px-2 py-1 rounded-full">
                  <Tag size={12} />
                  Lot No.管理中 ({availableSerials.length}個)
                </span>
              )}
            </div>
          </div>

          <form id="transaction-form" onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">処理タイプ</label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(TransactionType) as Array<keyof typeof TransactionType>)
                  .filter(key => key !== 'EDIT')
                  .map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setType(TransactionType[key]);
                      // Reset serial selections when switching types
                      setInSerialStr('');
                      setOutSerials([]);
                    }}
                    className={`py-2.5 px-3 text-sm font-medium rounded-lg border transition-all ${
                      type === TransactionType[key] 
                        ? 'bg-brand-primary/10 border-brand-primary text-brand-primary shadow-sm' 
                        : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {key === 'IN' ? '入庫' : key === 'OUT' ? '出庫' : '棚卸調整'}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {type === TransactionType.ADJUSTMENT ? '調整後の在庫数' : '数量'}
              </label>
              <input 
                type="number" 
                min={type === TransactionType.ADJUSTMENT ? 0 : 1}
                value={quantity} 
                onChange={(e) => setQuantity(Number(e.target.value))} 
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary text-lg" 
              />
            </div>

            {/* Lot No. 入庫UI */}
            {type === TransactionType.IN && (
              <div className="bg-brand-primary/5 p-4 rounded-lg border border-brand-primary/20">
                <label className="flex items-center gap-2 text-sm font-medium text-brand-accent mb-2">
                  <Tag size={16} />
                  資材Lot No. (任意)
                </label>
                <input 
                  type="text" 
                  value={inSerialStr} 
                  onChange={(e) => setInSerialStr(e.target.value)} 
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary bg-white text-sm" 
                  placeholder="例: SN-001, SN-002 (カンマ区切りで複数可)"
                />
                <p className="text-xs text-gray-500 mt-2">
                  固有のシリアルナンバーや個体識別IDがある場合は入力してください。
                </p>
              </div>
            )}

            {/* Lot No. 出庫UI */}
            {type === TransactionType.OUT && availableSerials.length > 0 && (
              <div className="bg-brand-primary/5 p-4 rounded-lg border border-brand-primary/20">
                <label className="flex items-center gap-2 text-sm font-medium text-brand-accent mb-3">
                  <Tag size={16} />
                  出庫するLot No.を選択 (任意)
                </label>
                <div className="space-y-2 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                  {availableSerials.map(serial => (
                    <label key={serial} className="flex items-center gap-3 p-2 bg-white border border-gray-200 rounded hover:border-brand-primary/50 cursor-pointer transition-colors">
                      <input 
                        type="checkbox" 
                        checked={outSerials.includes(serial)}
                        onChange={() => handleOutSerialToggle(serial)}
                        className="w-4 h-4 text-brand-primary focus:ring-brand-primary border-gray-300 rounded"
                      />
                      <span className="text-sm font-medium text-gray-700">{serial}</span>
                    </label>
                  ))}
                </div>
                {outSerials.length > 0 && (
                  <p className="text-xs font-medium text-brand-primary mt-3">
                    {outSerials.length}個のLot No.を選択中（出庫数量: {quantity}）
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">メモ (任意)</label>
              <input 
                type="text" 
                value={notes} 
                onChange={(e) => setNotes(e.target.value)} 
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary" 
                placeholder="入出庫の理由など"
              />
            </div>
          </form>
        </div>

        <div className="p-6 border-t border-gray-200 flex justify-end gap-3 bg-gray-50 rounded-b-xl shrink-0">
          <button onClick={onClose} className="px-5 py-2.5 text-gray-700 hover:bg-gray-200 rounded-lg font-medium transition-colors">
            キャンセル
          </button>
          <button type="submit" form="transaction-form" className="px-5 py-2.5 bg-brand-primary text-white rounded-lg font-medium hover:bg-brand-accent transition-colors shadow-sm">
            処理を実行
          </button>
        </div>
      </div>
    </div>
  );
};

