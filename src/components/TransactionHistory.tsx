import React, { useMemo, useState, useRef, useEffect } from 'react';
import { useInventoryStore } from '../store/useInventoryStore';
import { TransactionType } from '../types';
import { Filter, Search, Check, X } from 'lucide-react';

interface ColumnFilters {
  date: string;
  supplier: string[];
  model: string[];
  size: string[];
  materialName: string;
  operator: string[];
  type: string[];
  material_type: string[];
  serial_number: string;
  notes: string;
}

export const TransactionHistory: React.FC = () => {
  const materials = useInventoryStore(state => state.materials);

  const baseTransactions = useMemo(() => {
    return materials.flatMap(material => {
      return (material.transactions || []).map(tx => ({
        ...tx,
        materialName: `${material.part_number} - ${material.material}`,
        supplier: material.supplier || '-',
        material_type: material.material_type || '-',
        model: material.model || '-',
        size: material.size || '-'
      }));
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [materials]);

  const [filters, setFilters] = useState<ColumnFilters>({
    date: '',
    supplier: [],
    model: [],
    size: [],
    materialName: '',
    operator: [],
    type: [],
    material_type: [],
    serial_number: '',
    notes: ''
  });

  const [activeFilterColumn, setActiveFilterColumn] = useState<keyof ColumnFilters | null>(null);
  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setActiveFilterColumn(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const getTransactionTypeLabel = (type: string) => {
    if (type === TransactionType.IN) return '入庫';
    if (type === TransactionType.OUT) return '出庫';
    if (type === TransactionType.EDIT) return '編集';
    return '棚卸調整';
  };

  const filteredTransactions = useMemo(() => {
    return baseTransactions.filter(tx => {
      if (filters.date && !formatDate(tx.date).includes(filters.date)) return false;
      if (filters.supplier.length > 0 && !filters.supplier.includes(tx.supplier)) return false;
      if (filters.model.length > 0 && !filters.model.includes(tx.model)) return false;
      if (filters.size.length > 0 && !filters.size.includes(tx.size)) return false;
      if (filters.materialName && !tx.materialName.toLowerCase().includes(filters.materialName.toLowerCase())) return false;
      
      const op = tx.user_name || tx.user_email || '-';
      if (filters.operator.length > 0 && !filters.operator.includes(op)) return false;
      
      const typeLabel = getTransactionTypeLabel(tx.type);
      if (filters.type.length > 0 && !filters.type.includes(typeLabel)) return false;
      
      if (filters.material_type.length > 0 && !filters.material_type.includes(tx.material_type)) return false;
      
      if (filters.serial_number && !(tx.serial_number || '').toLowerCase().includes(filters.serial_number.toLowerCase())) return false;
      if (filters.notes && !(tx.notes || '').toLowerCase().includes(filters.notes.toLowerCase())) return false;

      return true;
    });
  }, [baseTransactions, filters]);

  const uniqueValues = useMemo(() => {
    return {
      supplier: Array.from(new Set(baseTransactions.map(t => t.supplier))).filter(Boolean).sort(),
      material_type: Array.from(new Set(baseTransactions.map(t => t.material_type))).filter(Boolean).sort(),
      model: Array.from(new Set(baseTransactions.map(t => t.model))).filter(Boolean).sort(),
      size: Array.from(new Set(baseTransactions.map(t => t.size))).filter(Boolean).sort(),
      operator: Array.from(new Set(baseTransactions.map(t => t.user_name || t.user_email || '-'))).sort(),
      type: ['入庫', '出庫', '編集', '棚卸調整']
    };
  }, [baseTransactions]);

  const handleCheckboxFilter = (column: keyof ColumnFilters, value: string) => {
    setFilters(prev => {
      const current = prev[column] as string[];
      if (current.includes(value)) {
        return { ...prev, [column]: current.filter(v => v !== value) };
      } else {
        return { ...prev, [column]: [...current, value] };
      }
    });
  };

  const clearFilter = (column: keyof ColumnFilters) => {
    setFilters(prev => ({
      ...prev,
      [column]: Array.isArray(prev[column]) ? [] : ''
    }));
    setActiveFilterColumn(null);
  };

  const renderFilterPopup = (column: keyof ColumnFilters, title: string, type: 'text' | 'checkbox') => {
    if (activeFilterColumn !== column) return null;

    const isActive = Array.isArray(filters[column]) ? (filters[column] as string[]).length > 0 : filters[column] !== '';

    return (
      <div 
        ref={filterRef}
        className="absolute top-full left-0 mt-2 bg-white rounded-xl shadow-xl border border-gray-200 p-4 min-w-[240px] z-50 animate-fade-in"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
          <span className="font-bold text-gray-900">{title}で絞り込み</span>
          {isActive && (
            <button 
              onClick={() => clearFilter(column)}
              className="text-xs text-gray-500 hover:text-brand-primary flex items-center gap-1"
            >
              <X size={14} /> クリア
            </button>
          )}
        </div>
        
        {type === 'text' ? (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              autoFocus
              value={filters[column] as string}
              onChange={(e) => setFilters(prev => ({ ...prev, [column]: e.target.value }))}
              placeholder="検索キーワード..."
              className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
            />
          </div>
        ) : (
          <div className="max-h-60 overflow-y-auto custom-scrollbar pr-2 space-y-1 -mx-2 px-2">
            {(uniqueValues as any)[column]?.map((val: string) => {
              const isChecked = (filters[column] as string[]).includes(val);
              return (
                <label 
                  key={val} 
                  className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded-lg cursor-pointer group transition-colors"
                >
                  <div className={`
                    w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors
                    ${isChecked 
                      ? 'bg-brand-primary border-brand-primary text-white' 
                      : 'border-gray-300 bg-white group-hover:border-brand-primary'
                    }
                  `}>
                    {isChecked && <Check size={14} strokeWidth={3} />}
                  </div>
                  <input
                    type="checkbox"
                    className="hidden"
                    checked={isChecked}
                    onChange={() => handleCheckboxFilter(column, val)}
                  />
                  <span className="text-sm text-gray-700 truncate">{val}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderTH = (label: string, columnId: keyof ColumnFilters | null, type: 'text' | 'checkbox' = 'text', alignRight = false) => {
    if (!columnId) {
      return <th className={`px-6 py-4 font-medium ${alignRight ? 'text-right' : ''}`}>{label}</th>;
    }

    const isActive = Array.isArray(filters[columnId]) ? (filters[columnId] as string[]).length > 0 : filters[columnId] !== '';

    return (
      <th className={`px-6 py-4 font-medium relative ${alignRight ? 'text-right' : ''}`}>
        <div className={`flex items-center gap-2 cursor-pointer hover:text-brand-primary transition-colors ${alignRight ? 'justify-end' : ''}`}
             onClick={(e) => {
               e.stopPropagation();
               setActiveFilterColumn(activeFilterColumn === columnId ? null : columnId);
             }}
        >
          {label}
          <div className={`p-1 rounded-md transition-colors ${isActive ? 'bg-brand-primary/10 text-brand-primary' : 'text-gray-400 hover:bg-gray-100'}`}>
            <Filter size={14} className={isActive ? 'fill-brand-primary/20' : ''} />
          </div>
        </div>
        {renderFilterPopup(columnId, label, type)}
      </th>
    );
  };

  return (
    <div className="h-full flex flex-col bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="p-6 border-b border-gray-200 shrink-0 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">入出庫履歴</h2>
          <p className="text-sm text-gray-500 mt-1">すべてのアイテムの入出庫および調整の履歴を表示します。</p>
        </div>
        <div className="text-sm font-medium text-brand-primary bg-brand-primary/10 px-3 py-1.5 rounded-lg">
          全 {filteredTransactions.length} 件
        </div>
      </div>
      
      <div className="flex-1 overflow-auto custom-scrollbar">
        <table className="w-full min-w-max text-lg text-left">
          <thead className="text-base text-gray-500 uppercase bg-gray-50 sticky top-0 z-10 shadow-sm">
            <tr>
              {renderTH('日時', 'date', 'text')}
              {renderTH('メーカー', 'supplier', 'checkbox')}
              {renderTH('資材タイプ', 'material_type', 'checkbox')}
              {renderTH('型式', 'model', 'checkbox')}
              {renderTH('サイズ', 'size', 'checkbox')}
              {renderTH('アイテム', 'materialName', 'text')}
              {renderTH('操作者', 'operator', 'checkbox')}
              {renderTH('処理タイプ', 'type', 'checkbox')}
              {renderTH('数量', null, 'text', true)}
              {renderTH('Lot No.', 'serial_number', 'text')}
              {renderTH('メモ', 'notes', 'text')}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredTransactions.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-6 py-12 text-center text-gray-500">
                  条件に一致する履歴がありません
                </td>
              </tr>
            ) : (
              filteredTransactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap text-gray-600 font-mono text-lg">
                    {formatDate(tx.date)}
                  </td>
                  <td className="px-6 py-4 text-gray-600">
                    {tx.supplier}
                  </td>
                  <td className="px-6 py-4 text-gray-600">
                    {tx.material_type}
                  </td>
                  <td className="px-6 py-4 text-gray-600 font-mono text-lg">
                    {tx.model}
                  </td>
                  <td className="px-6 py-4 text-gray-600 font-mono text-lg">
                    {tx.size}
                  </td>
                  <td className="px-6 py-4 font-medium text-gray-900">
                    {tx.materialName}
                  </td>
                  <td className="px-6 py-4 text-gray-600">
                    {tx.user_name || tx.user_email || '-'}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-base font-bold ${
                      tx.type === TransactionType.IN 
                        ? 'bg-emerald-100 text-emerald-800' 
                        : tx.type === TransactionType.OUT 
                          ? 'bg-rose-100 text-rose-800' 
                          : tx.type === TransactionType.EDIT
                            ? 'bg-gray-100 text-gray-800 border border-gray-200'
                            : 'bg-amber-100 text-amber-800'
                    }`}>
                      {getTransactionTypeLabel(tx.type)}
                    </span>
                  </td>
                  <td className={`px-6 py-4 whitespace-nowrap text-right font-bold text-2xl ${
                    tx.type === TransactionType.IN 
                      ? 'text-emerald-600' 
                      : tx.type === TransactionType.OUT 
                        ? 'text-rose-600' 
                        : tx.type === TransactionType.EDIT
                          ? 'text-gray-400'
                          : 'text-amber-600'
                  }`}>
                    {tx.type === TransactionType.EDIT ? '-' : (
                      <>
                        {tx.type === TransactionType.IN ? '+' : tx.type === TransactionType.OUT ? '-' : ''}
                        {tx.quantity}
                      </>
                    )}
                  </td>
                  <td className="px-6 py-4 text-gray-600 whitespace-nowrap">
                    {tx.serial_number ? (
                      <span className="bg-gray-100 px-3 py-1 rounded text-base font-mono border border-gray-200">
                        {tx.serial_number}
                      </span>
                    ) : (
                      <span className="text-gray-300">-</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-gray-500 whitespace-nowrap">
                    {tx.notes || '-'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
