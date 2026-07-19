import React, { useState, useMemo } from 'react';
import { useInventoryStore } from '../store/useInventoryStore';
import { Plus, Edit2, ArrowRightLeft, AlertTriangle, Download, ArrowUp, ArrowDown, Filter, RefreshCw } from 'lucide-react';
import { MaterialModal } from './MaterialModal';
import { TransactionModal } from './TransactionModal';
import { MatrixView } from './MatrixView';
import { exportToExcel } from '../utils/excel';
import type { Material, ColumnDef } from '../types';

const normalizeText = (text: string) => {
  if (!text) return '';
  return text
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (s) => String.fromCharCode(s.charCodeAt(0) - 0xFEE0))
    .replace(/[\s　]+/g, '')
    .toLowerCase();
};

type SortKey = keyof Material | 'total_price';

export const Dashboard: React.FC = () => {
  const materials = useInventoryStore(state => state.materials);
  const columns = useInventoryStore(state => state.columns);
  const materialTypes = useInventoryStore(state => state.materialTypes);
  const updateColumn = useInventoryStore(state => state.updateColumn);
  const fetchData = useInventoryStore(state => state.fetchData);
  const isLoading = useInventoryStore(state => state.isLoading);
  const globalSearchTerm = useInventoryStore(state => state.globalSearchTerm);
  
  const displayMaterialTypes = useMemo(() => ['全て', ...materialTypes], [materialTypes]);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMaterialType, setSelectedMaterialType] = useState('全て');
  const [selectedGrainSize, setSelectedGrainSize] = useState('全て');

  const grainLabel = useMemo(() => {
    if (selectedMaterialType === 'PCD' || selectedMaterialType === 'CBN') return '粒径';
    if (selectedMaterialType === '砥石') return '砥石番手';
    return '資材仕様';
  }, [selectedMaterialType]);

  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: 'asc' | 'desc' } | null>(null);
  const [columnFilters, setColumnFilters] = useState<Record<string, string[] | undefined>>({});
  const [activeFilterColumn, setActiveFilterColumn] = useState<string | null>(null);
  
  const [isMaterialModalOpen, setMaterialModalOpen] = useState(false);
  const [editingMaterialId, setEditingMaterialId] = useState<string | undefined>(undefined);
  
  const [isTransactionModalOpen, setTransactionModalOpen] = useState(false);
  const [transactionMaterialId, setTransactionMaterialId] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'list' | 'matrix'>('list');

  const handleSort = (key: SortKey, forceDirection?: 'asc' | 'desc') => {
    if (forceDirection) {
      setSortConfig({ key, direction: forceDirection });
      return;
    }
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const visibleColumns = useMemo(() => {
    return [...columns].filter(c => c.visible).sort((a, b) => a.order - b.order);
  }, [columns]);

  const uniqueGrainSizes = useMemo(() => {
    const sizes = new Set<string>();
    materials.forEach(m => {
      if (m.material) sizes.add(m.material);
    });
    return Array.from(sizes).sort((a, b) => {
      const extractNum = (val: any) => {
        if (val == null) return NaN;
        const str = String(val);
        const match = str.match(/-?\d*\.?\d+/);
        return match ? parseFloat(match[0]) : NaN;
      };
      const numA = extractNum(a);
      const numB = extractNum(b);
      const isNumA = !isNaN(numA);
      const isNumB = !isNaN(numB);
      if (isNumA && isNumB) {
        if (numA === numB) return String(a).localeCompare(String(b));
        return numA - numB;
      } else if (isNumA) return -1;
      else if (isNumB) return 1;
      return String(a).localeCompare(String(b));
    });
  }, [materials]);

  const processedMaterials = useMemo(() => {
    const normalizedSearch = normalizeText(searchTerm);
    const normalizedGlobalSearch = normalizeText(globalSearchTerm);

    let result = materials.filter(m => {
      if (normalizedSearch) {
        const matchesSearch = visibleColumns.some(c => {
          const val = m[c.id];
          return val !== undefined && val !== null && normalizeText(String(val)).includes(normalizedSearch);
        });
        if (!matchesSearch) return false;
      }
      
      if (normalizedGlobalSearch) {
        const matchesGlobalSearch = visibleColumns.some(c => {
          const val = m[c.id];
          return val !== undefined && val !== null && normalizeText(String(val)).includes(normalizedGlobalSearch);
        });
        if (!matchesGlobalSearch) return false;
      }
      
      if (selectedMaterialType !== '全て' && String(m.material_type) !== selectedMaterialType) {
        return false;
      }
      
      if (selectedGrainSize !== '全て' && String(m.material) !== selectedGrainSize) {
        return false;
      }
      
      for (const [colId, selectedValues] of Object.entries(columnFilters)) {
        if (selectedValues !== undefined) {
          const val = String(m[colId as keyof Material] ?? '');
          if (!selectedValues.includes(val)) {
            return false;
          }
        }
      }
      
      return true;
    });

    if (sortConfig !== null) {
      result.sort((a, b) => {
        let aVal: string | number | undefined;
        let bVal: string | number | undefined;

        if (sortConfig.key === 'total_price') {
          aVal = (a.unit_price || 0) * (a.quantity || 0);
          bVal = (b.unit_price || 0) * (b.quantity || 0);
        } else if (sortConfig.key === 'order_alert') {
          aVal = (a.quantity || 0) <= (a.min_stock || 0) ? 1 : 0;
          bVal = (b.quantity || 0) <= (b.min_stock || 0) ? 1 : 0;
        } else {
          aVal = a[sortConfig.key as string] as string | number | undefined;
          bVal = b[sortConfig.key as string] as string | number | undefined;
        }
        
        if (aVal === undefined && bVal === undefined) return 0;
        if (aVal === undefined) return sortConfig.direction === 'asc' ? 1 : -1;
        if (bVal === undefined) return sortConfig.direction === 'asc' ? -1 : 1;

        if (typeof aVal === 'string' && typeof bVal === 'string') {
          return sortConfig.direction === 'asc' 
            ? aVal.localeCompare(bVal) 
            : bVal.localeCompare(aVal);
        }
        
        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return result;
  }, [materials, searchTerm, globalSearchTerm, selectedMaterialType, selectedGrainSize, sortConfig, visibleColumns, columnFilters]);

  const SortableHeader = ({ column }: { column: ColumnDef }) => {
    const handleMouseDown = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const startX = e.pageX;
      const startWidth = column.width;
      
      const handleMouseMove = (moveEvent: MouseEvent) => {
        const delta = moveEvent.pageX - startX;
        const newWidth = Math.max(50, startWidth + delta);
        updateColumn(column.id, { width: newWidth });
      };
      
      const handleMouseUp = () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
      
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    };

    const isRightAligned = column.type === 'number' || column.type === 'calculated';
    const isCenterAligned = column.type === 'status';

    const uniqueValues = useMemo(() => {
      const vals = new Set<string>();
      materials.forEach(m => {
        if (selectedMaterialType !== '全て' && m.material_type !== selectedMaterialType) return;
        if (selectedGrainSize !== '全て' && m.grain_size !== selectedGrainSize) return;
        
        const val = m[column.id as keyof Material];
        if (val !== undefined && val !== null && val !== '') {
          vals.add(String(val));
        }
      });
      return Array.from(vals).sort();
    }, [materials, column.id, selectedMaterialType, selectedGrainSize]);

    return (
      <th 
        style={{ width: column.width, minWidth: column.width, maxWidth: column.width }}
        className={`relative px-4 py-3 group hover:bg-gray-100 transition-colors select-none text-${isRightAligned ? 'right' : isCenterAligned ? 'center' : 'left'}`}
      >
        <div className="flex items-center justify-between gap-1 w-full relative">
          <div 
            className={`flex items-center gap-1 flex-1 justify-${isRightAligned ? 'end' : isCenterAligned ? 'center' : 'start'} overflow-hidden`}
          >
            <span className="truncate">{column.label}</span>
            {sortConfig?.key === column.id && (
              sortConfig.direction === 'asc' ? <ArrowUp size={14} className="text-brand-primary shrink-0" /> : <ArrowDown size={14} className="text-brand-primary shrink-0" />
            )}
          </div>
          
          <div className="shrink-0 relative z-20">
            <button 
              onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === column.id ? null : column.id); }}
              className={`p-1 rounded transition-colors ${columnFilters[column.id] !== undefined ? 'bg-brand-primary/10' : 'hover:bg-gray-200'}`}
            >
              <Filter size={14} className={columnFilters[column.id] !== undefined ? 'text-brand-primary' : 'text-gray-400'} />
            </button>
            {activeFilterColumn === column.id && (
              <>
                <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(null); }} />
                <div className="absolute top-full right-0 mt-1 bg-white border border-gray-200 shadow-xl rounded-lg p-2 z-50 min-w-[200px] max-h-64 overflow-y-auto text-left font-normal" onClick={e => e.stopPropagation()}>
                  <div className="flex justify-between items-center mb-2 pb-2 border-b border-gray-100">
                    <span className="text-xs font-bold text-gray-700">絞り込み・並べ替え</span>
                    <button onClick={() => setColumnFilters(prev => ({ ...prev, [column.id]: undefined }))} className="text-xs text-brand-primary hover:underline">クリア</button>
                  </div>
                  <div className="flex flex-col border-b border-gray-100 pb-2 mb-2">
                    <button 
                      onClick={() => { handleSort(column.id as SortKey, 'asc'); setActiveFilterColumn(null); }}
                      className="text-left px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-100 rounded flex items-center gap-2"
                    >
                      <ArrowUp size={14} className="text-gray-400" />
                      昇順で並べ替え
                    </button>
                    <button 
                      onClick={() => { handleSort(column.id as SortKey, 'desc'); setActiveFilterColumn(null); }}
                      className="text-left px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-100 rounded flex items-center gap-2"
                    >
                      <ArrowDown size={14} className="text-gray-400" />
                      降順で並べ替え
                    </button>
                  </div>
                  <div className="flex flex-col gap-1">
                    {uniqueValues.length > 0 && (
                      <label className="flex items-center gap-2 py-1 px-1.5 hover:bg-gray-50 rounded cursor-pointer border-b border-gray-100 mb-1">
                        <input 
                          type="checkbox" 
                          checked={columnFilters[column.id] === undefined}
                          onChange={(e) => {
                            setColumnFilters(prev => {
                              if (e.target.checked) return { ...prev, [column.id]: undefined };
                              return { ...prev, [column.id]: [] };
                            });
                          }}
                          className="text-brand-primary focus:ring-brand-primary rounded border-gray-300"
                        />
                        <span className="text-sm font-bold text-gray-700">(すべて選択)</span>
                      </label>
                    )}
                    {uniqueValues.map(val => {
                      const isAll = columnFilters[column.id] === undefined;
                      const isChecked = isAll || (columnFilters[column.id]?.includes(val) ?? false);
                      return (
                        <label key={val} className="flex items-center gap-2 py-1 px-1.5 hover:bg-gray-50 rounded cursor-pointer">
                          <input 
                            type="checkbox" 
                            checked={isChecked}
                            onChange={(e) => {
                              setColumnFilters(prev => {
                                const currentAll = prev[column.id] === undefined;
                                if (currentAll) {
                                  if (!e.target.checked) {
                                    return { ...prev, [column.id]: uniqueValues.filter(v => v !== val) };
                                  }
                                  return prev;
                                } else {
                                  const current = prev[column.id] || [];
                                  let next;
                                  if (e.target.checked) next = [...current, val];
                                  else next = current.filter(v => v !== val);
                                  
                                  if (next.length === uniqueValues.length) return { ...prev, [column.id]: undefined };
                                  return { ...prev, [column.id]: next };
                                }
                              });
                            }}
                            className="text-brand-primary focus:ring-brand-primary rounded border-gray-300"
                          />
                          <span className="text-sm text-gray-700 truncate" title={val}>{val}</span>
                        </label>
                      );
                    })}
                    {uniqueValues.length === 0 && <span className="text-xs text-gray-500 p-2">データがありません</span>}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
        <div 
          onMouseDown={handleMouseDown} 
          className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize hover:bg-brand-primary/50 group-hover:bg-gray-200/50 z-10" 
        />
      </th>
    );
  };

  const renderCell = (m: Material, col: ColumnDef) => {
    if (col.id === 'order_alert') {
      const isLowStock = (m.quantity || 0) <= (m.min_stock || 0);
      return (
        <div className="flex justify-center">
          {isLowStock ? (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium bg-red-50 text-red-700 border border-red-200">
              <AlertTriangle size={12} />
              発注推奨
            </span>
          ) : (
            <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-green-50 text-green-700 border border-green-200">
              適正在庫
            </span>
          )}
        </div>
      );
    }

    if (col.id === 'total_price') {
      return `¥${((m.unit_price || 0) * (m.quantity || 0)).toLocaleString()}`;
    }

    const val = m[col.id];
    
    if (val === undefined || val === null) return '-';

    if (col.type === 'number' || (typeof val === 'number')) {
      if (col.id === 'unit_price') return `¥${val.toLocaleString()}`;
      return val.toLocaleString();
    }

    return val;
  };

  const role = useInventoryStore(state => state.currentUserRole);
  const isViewer = role === 'viewer';

  return (
    <div className="min-h-full flex flex-col space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between shrink-0 gap-4">
        <div>
          <h2 className="text-2xl font-bold text-neutral-dark">在庫一覧</h2>
          <p className="text-gray-500 mt-1">すべての在庫アイテムの管理と状況確認</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200">
            <button 
              onClick={() => setViewMode('list')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${viewMode === 'list' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              リスト表示
            </button>
            <button 
              onClick={() => setViewMode('matrix')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${viewMode === 'matrix' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              マトリックス表示
            </button>
          </div>
          
          <button 
            onClick={() => fetchData()}
            disabled={isLoading}
            className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg font-medium hover:bg-gray-50 transition-colors shadow-sm disabled:opacity-50"
          >
            <RefreshCw size={18} className={isLoading ? "animate-spin" : ""} />
            最新の情報に更新
          </button>

          <button 
            onClick={() => exportToExcel(materials, columns)}
            disabled={isLoading}
            className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg font-medium hover:bg-gray-50 transition-colors shadow-sm disabled:opacity-50"
          >
            <Download size={18} />
            エクスポート
          </button>
          
          {!isViewer && (
            <button 
              onClick={() => { setEditingMaterialId(undefined); setMaterialModalOpen(true); }}
              className="flex items-center gap-2 bg-brand-primary text-white px-4 py-2 rounded-lg font-medium hover:bg-brand-accent transition-colors shadow-sm"
            >
              <Plus size={18} />
              新規資材登録
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col flex-1 min-h-[calc(100vh-120px)] md:min-h-0">
        <div className="p-4 border-b border-gray-200 bg-gray-50/50 flex flex-col gap-4 shrink-0">
          <div className="flex justify-between items-center">
            <div className="relative">
              <input
                type="text"
                placeholder="表示中の項目で絞り込み..."
                className="w-80 px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="text-sm font-medium text-gray-700">
              合計在庫金額: <span className="text-brand-primary text-lg ml-1">{processedMaterials.reduce((sum, m) => sum + ((m.unit_price || 0) * (m.quantity || 0)), 0).toLocaleString()} 円</span>
            </div>
          </div>
          
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700 whitespace-nowrap">資材タイプ:</span>
              <div className="flex flex-wrap gap-1">
                {displayMaterialTypes.map(type => (
                  <button
                    key={type}
                    onClick={() => {
                      if (selectedMaterialType !== type) {
                        setSelectedMaterialType(type);
                        setColumnFilters(prev => ({ ...prev, supplier: undefined }));
                      }
                    }}
                    className={`px-3 py-1 text-sm rounded-full transition-colors ${
                      selectedMaterialType === type
                        ? 'bg-brand-primary text-white font-medium'
                        : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 border-l border-gray-200 pl-4">
              <span className="text-sm font-medium text-gray-700 whitespace-nowrap">{grainLabel}:</span>
              <select 
                value={selectedGrainSize} 
                onChange={(e) => setSelectedGrainSize(e.target.value)}
                className="px-3 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-brand-primary bg-white"
              >
                <option value="全て">全て</option>
                {uniqueGrainSizes.map(size => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {viewMode === 'list' ? (
          <div className="overflow-auto flex-1 relative">
          <table className="w-full text-left text-sm whitespace-nowrap table-fixed">
            <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-200 sticky top-0 z-20">
              <tr>
                {visibleColumns.map(col => (
                  <SortableHeader key={col.id} column={col} />
                ))}
                <th className="px-4 py-3 text-center w-24 sticky right-0 bg-gray-50 shadow-[-4px_0_6px_-1px_rgb(0,0,0,0.05)]">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {processedMaterials.map((m) => {
                const bgColor = m.availability_color === '青色' ? 'bg-blue-100' : m.availability_color === 'オレンジ色' ? 'bg-orange-100' : '';
                const hoverBgColor = m.availability_color === '青色' ? 'hover:bg-blue-200' : m.availability_color === 'オレンジ色' ? 'hover:bg-orange-200' : 'hover:bg-gray-50';
                const stickyBgColor = m.availability_color === '青色' ? 'bg-blue-100' : m.availability_color === 'オレンジ色' ? 'bg-orange-100' : 'bg-white';
                const stickyHoverBgColor = m.availability_color === '青色' ? 'group-hover:bg-blue-200' : m.availability_color === 'オレンジ色' ? 'group-hover:bg-orange-200' : 'group-hover:bg-gray-50';
                
                return (
                  <tr key={m.id} className={`${bgColor} ${hoverBgColor} transition-colors group`}>
                    {visibleColumns.map(col => {
                      const isRightAligned = col.type === 'number' || col.type === 'calculated';
                      const isCenterAligned = col.type === 'status';
                      
                      return (
                        <td 
                          key={col.id} 
                          className={`px-4 py-3 truncate ${
                            isRightAligned ? 'text-right' : isCenterAligned ? 'text-center' : 'text-left'
                          } ${
                            col.id === 'part_number' ? 'font-medium text-gray-900' : 'text-gray-600'
                          }`}
                        >
                          {renderCell(m, col)}
                        </td>
                      );
                    })}
                    <td className={`px-4 py-3 sticky right-0 ${stickyBgColor} ${stickyHoverBgColor} shadow-[-4px_0_6px_-1px_rgb(0,0,0,0.05)] transition-colors`}>
                      <div className="flex items-center justify-center gap-2">
                        {!isViewer && (
                          <>
                            <button 
                              onClick={() => { setEditingMaterialId(m.id); setMaterialModalOpen(true); }}
                              className="p-1.5 text-gray-500 hover:text-brand-primary hover:bg-brand-primary/10 rounded-lg transition-colors border border-transparent hover:border-brand-primary/20" 
                              title="編集"
                            >
                              <Edit2 size={16} />
                            </button>
                            <button 
                              onClick={() => { setTransactionMaterialId(m.id); setTransactionModalOpen(true); }}
                              className="px-2.5 py-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors flex items-center gap-1.5 font-bold shadow-sm border border-emerald-200" 
                              title="入出庫処理"
                            >
                              <ArrowRightLeft size={14} />
                              <span className="text-xs">入出庫</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {processedMaterials.length === 0 && (
                <tr>
                  <td colSpan={visibleColumns.length + 1} className="px-6 py-12 text-center text-gray-500">
                    該当するアイテムがありません。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        ) : (
          <MatrixView 
            materials={processedMaterials} 
            selectedMaterialType={selectedMaterialType}
            onEdit={(id) => { setEditingMaterialId(id); setMaterialModalOpen(true); }}
            onTransaction={(id) => { setTransactionMaterialId(id); setTransactionModalOpen(true); }}
          />
        )}
      </div>

      <MaterialModal 
        isOpen={isMaterialModalOpen} 
        onClose={() => setMaterialModalOpen(false)} 
        materialId={editingMaterialId} 
      />
      <TransactionModal 
        isOpen={isTransactionModalOpen} 
        onClose={() => setTransactionModalOpen(false)} 
        materialId={transactionMaterialId} 
      />
    </div>
  );
};
