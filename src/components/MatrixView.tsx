import React, { useMemo, useState } from 'react';
import { Edit2, ArrowRightLeft, Filter } from 'lucide-react';
import type { Material } from '../types';
import { useInventoryStore } from '../store/useInventoryStore';

export const MatrixView: React.FC<{ 
  materials?: Material[],
  selectedMaterialType?: string,
  onEdit: (id: string) => void,
  onTransaction: (id: string) => void
}> = ({ materials = [], selectedMaterialType, onEdit, onTransaction }) => {

  const role = useInventoryStore(state => state.currentUserRole);
  const isViewer = role === 'viewer';

  const grainLabel = useMemo(() => {
    if (selectedMaterialType === 'PCD' || selectedMaterialType === 'CBN') return '粒径';
    if (selectedMaterialType === '砥石') return '砥石番手';
    return '資材仕様';
  }, [selectedMaterialType]);

  const { suppliers, materialsList, matrix } = useMemo(() => {
    const supps = new Set<string>();
    const mats = new Set<string>();

    materials.forEach(m => {
      if (m.supplier) supps.add(m.supplier);
      if (m.material) mats.add(m.material); // using material as grain size
    });

    const suppliersArr = Array.from(supps).sort();
    const materialsArr = Array.from(mats).sort((a, b) => {
      // 最初の数値を抽出して比較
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
        if (numA === numB) {
          return String(a).localeCompare(String(b)); // 数値が同じ場合は文字列として比較
        }
        return numA - numB; // 数値の小さい順
      } else if (isNumA) {
        return -1; // 数値があるものを優先
      } else if (isNumB) {
        return 1;
      } else {
        return String(a).localeCompare(String(b)); // どちらも数値がない場合はアルファベット順
      }
    });

    // Map: material -> supplier -> Material[]
    const matx: Record<string, Record<string, any[]>> = {};
    materialsArr.forEach(m => {
      matx[m] = {};
      suppliersArr.forEach(s => {
        matx[m][s] = [];
      });
    });

    materials.forEach(m => {
      if (m.material && m.supplier) {
        matx[m.material][m.supplier].push(m);
      }
    });

    return { suppliers: suppliersArr, materialsList: materialsArr, matrix: matx };
  }, [materials]);

  const getBgColor = (item: Material) => {
    if (item.quantity === 0 || String(item.quantity) === '0') return 'bg-gray-300';
    if (item.availability_color === '青色') return 'bg-blue-200 border-blue-300';
    if (item.availability_color === 'オレンジ色') return 'bg-orange-200 border-orange-300';
    return 'bg-white border-gray-200';
  };

  const [contentFontSize, setContentFontSize] = useState(12);
  const [activeFilterColumn, setActiveFilterColumn] = useState<string | null>(null);
  const [grainFilters, setGrainFilters] = useState<string[] | undefined>(undefined);
  const [supplierFilters, setSupplierFilters] = useState<Record<string, string[] | undefined>>({});
  const [selectedSupplierColumn, setSelectedSupplierColumn] = useState<string | null>(null);

  React.useEffect(() => {
    setSelectedSupplierColumn(null);
    setSupplierFilters({});
  }, [selectedMaterialType]);

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-white rounded-b-xl">
      <div className="p-2 border-b border-gray-200 bg-gray-50 flex items-center justify-end gap-3 z-30 shrink-0">
        <label className="flex items-center gap-2 text-sm text-gray-700 font-medium cursor-pointer">
          セルの文字サイズ:
          <input 
            type="range" 
            min="10" 
            max="24" 
            value={contentFontSize} 
            onChange={(e) => setContentFontSize(Number(e.target.value))}
            className="w-32 cursor-pointer accent-brand-primary"
          />
          <span className="w-10 text-right">{contentFontSize}px</span>
        </label>
      </div>
      <div className="overflow-auto flex-1 relative">
      <table className="w-full text-center text-sm border-collapse table-auto min-w-max">
        <thead className="bg-[#4a72a4] text-white sticky top-0 z-20">
          <tr>
            <th className="border border-gray-300 p-0 min-w-[150px] font-medium sticky left-0 z-40 bg-[#3b5d8a]" style={{ fontSize: `${contentFontSize}px` }}>
              <div className="flex items-center justify-between p-3 relative">
                <span>{grainLabel}</span>
                <button 
                  onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'grain' ? null : 'grain'); }}
                  className={`p-1 rounded transition-colors ${grainFilters !== undefined ? 'bg-brand-primary/20 text-white' : 'hover:bg-white/20 text-white/70'}`}
                >
                  <Filter size={14} />
                </button>
                {activeFilterColumn === 'grain' && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(null); }} />
                    <div className="absolute top-full left-0 mt-1 bg-white border border-gray-200 shadow-xl rounded-lg p-2 z-50 min-w-[200px] max-h-64 overflow-y-auto text-left font-normal text-gray-800 text-sm" onClick={e => e.stopPropagation()}>
                      <div className="flex justify-between items-center mb-2 pb-2 border-b border-gray-100">
                        <span className="font-bold">絞り込み</span>
                        <button onClick={() => setGrainFilters(undefined)} className="text-brand-primary hover:underline">クリア</button>
                      </div>
                      <div className="flex flex-col gap-1">
                        {materialsList.length > 0 && (
                          <label className="flex items-center gap-2 py-1 px-1.5 hover:bg-gray-50 rounded cursor-pointer border-b border-gray-100 mb-1">
                            <input 
                              type="checkbox" 
                              checked={grainFilters === undefined}
                              onChange={(e) => {
                                if (e.target.checked) setGrainFilters(undefined);
                                else setGrainFilters([]);
                              }}
                              className="text-brand-primary focus:ring-brand-primary rounded border-gray-300"
                            />
                            <span className="text-sm font-bold text-gray-700">(すべて選択)</span>
                          </label>
                        )}
                        {materialsList.map(val => {
                          const isChecked = grainFilters === undefined || grainFilters.includes(val);
                          return (
                          <label key={val} className="flex items-center gap-2 py-1 px-1.5 hover:bg-gray-50 rounded cursor-pointer">
                            <input 
                              type="checkbox" 
                              checked={isChecked}
                              onChange={(e) => {
                                const currentAll = grainFilters === undefined;
                                if (currentAll) {
                                  if (!e.target.checked) setGrainFilters(materialsList.filter(v => v !== val));
                                } else {
                                  const current = grainFilters || [];
                                  let next;
                                  if (e.target.checked) next = [...current, val];
                                  else next = current.filter(v => v !== val);
                                  
                                  if (next.length === materialsList.length) setGrainFilters(undefined);
                                  else setGrainFilters(next);
                                }
                              }}
                              className="text-brand-primary focus:ring-brand-primary rounded border-gray-300"
                            />
                            <span className="truncate" title={val}>{val}</span>
                          </label>
                        )})}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </th>
            {suppliers.map(s => {
              if (selectedSupplierColumn && selectedSupplierColumn !== s) return null;

              const uniqueModels = Array.from(new Set(
                materialsList.flatMap(mat => (matrix[mat]?.[s] || []).map(item => String(item.model || '')))
              )).filter(Boolean).sort();

              return (
              <th key={s} className="border border-gray-300 p-0 min-w-[250px] font-medium" style={{ fontSize: `${contentFontSize}px` }}>
                <div 
                  className="flex items-center justify-between p-3 relative cursor-pointer hover:bg-black/5 transition-colors"
                  onClick={() => setSelectedSupplierColumn(selectedSupplierColumn === s ? null : s)}
                  title={selectedSupplierColumn === s ? "クリックで全列表示に戻す" : "クリックでこの列のみ表示"}
                >
                  <span className="flex-1 text-left font-bold text-white">
                    {s}
                  </span>
                  <button 
                    onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === `sup_${s}` ? null : `sup_${s}`); }}
                    className={`p-1 rounded transition-colors ${supplierFilters[s] !== undefined ? 'bg-brand-primary/20 text-white' : 'hover:bg-white/20 text-white/70'}`}
                  >
                    <Filter size={14} />
                  </button>
                  {activeFilterColumn === `sup_${s}` && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(null); }} />
                      <div className="absolute top-full right-0 mt-1 bg-white border border-gray-200 shadow-xl rounded-lg p-2 z-50 min-w-[200px] max-h-64 overflow-y-auto text-left font-normal text-gray-800 text-sm" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-2 pb-2 border-b border-gray-100">
                          <span className="font-bold">絞り込み: 名称</span>
                          <button onClick={() => setSupplierFilters(prev => ({ ...prev, [s]: undefined }))} className="text-brand-primary hover:underline">クリア</button>
                        </div>
                        <div className="flex flex-col gap-1">
                          {uniqueModels.length > 0 && (
                            <label className="flex items-center gap-2 py-1 px-1.5 hover:bg-gray-50 rounded cursor-pointer border-b border-gray-100 mb-1">
                              <input 
                                type="checkbox" 
                                checked={supplierFilters[s] === undefined}
                                onChange={(e) => {
                                  setSupplierFilters(prev => {
                                    if (e.target.checked) return { ...prev, [s]: undefined };
                                    return { ...prev, [s]: [] };
                                  });
                                }}
                                className="text-brand-primary focus:ring-brand-primary rounded border-gray-300"
                              />
                              <span className="text-sm font-bold text-gray-700">(すべて選択)</span>
                            </label>
                          )}
                          {uniqueModels.map(val => {
                            const isChecked = supplierFilters[s] === undefined || supplierFilters[s]?.includes(val);
                            return (
                            <label key={val} className="flex items-center gap-2 py-1 px-1.5 hover:bg-gray-50 rounded cursor-pointer">
                              <input 
                                type="checkbox" 
                                checked={isChecked}
                                onChange={(e) => {
                                  setSupplierFilters(prev => {
                                    const currentAll = prev[s] === undefined;
                                    if (currentAll) {
                                      if (!e.target.checked) return { ...prev, [s]: uniqueModels.filter(v => v !== val) };
                                      return prev;
                                    } else {
                                      const current = prev[s] || [];
                                      let next;
                                      if (e.target.checked) next = [...current, val];
                                      else next = current.filter(v => v !== val);
                                      
                                      if (next.length === uniqueModels.length) return { ...prev, [s]: undefined };
                                      return { ...prev, [s]: next };
                                    }
                                  });
                                }}
                                className="text-brand-primary focus:ring-brand-primary rounded border-gray-300"
                              />
                              <span className="truncate" title={val}>{val}</span>
                            </label>
                            );
                          })}
                          {uniqueModels.length === 0 && <span className="text-xs text-gray-500 p-2">データがありません</span>}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </th>
            )})}
          </tr>
        </thead>
        <tbody>
          {materialsList.filter(mat => {
            if (grainFilters !== undefined && !grainFilters.includes(mat)) return false;
            
            if (selectedSupplierColumn) {
              let items = matrix[mat]?.[selectedSupplierColumn] || [];
              if (supplierFilters[selectedSupplierColumn] !== undefined) {
                items = items.filter(item => supplierFilters[selectedSupplierColumn]!.includes(String(item.model || '')));
              }
              if (items.length === 0) return false;
            }
            
            return true;
          }).map(mat => (
            <tr key={mat} className="hover:bg-gray-50 group">
              <td className="border border-gray-300 p-0 align-top font-bold bg-gray-50 text-gray-800 sticky left-0 z-10 group-hover:bg-gray-100 transition-colors text-center whitespace-nowrap">
                <div className="sticky top-[60px] p-4 leading-none" style={{ fontSize: `${contentFontSize * 2}px` }}>
                  {mat}
                </div>
              </td>
              {suppliers.map(sup => {
                if (selectedSupplierColumn && selectedSupplierColumn !== sup) return null;

                let items = matrix[mat]?.[sup] || [];
                if (supplierFilters[sup] !== undefined) {
                  items = items.filter(item => supplierFilters[sup]!.includes(String(item.model || '')));
                }
                return (
                  <td key={`${mat}-${sup}`} className="border border-gray-300 align-top p-0 relative">
                    {items.length === 0 ? (
                      <div className="h-full w-full min-h-[120px] bg-white"></div>
                    ) : (
                      <div className="flex flex-col h-full divide-y-2 divide-gray-400">
                        {items.map(item => (
                          <div key={item.id} className={`p-2 flex flex-col gap-0.5 text-left ${getBgColor(item)}`} style={{ fontSize: `${contentFontSize}px` }}>
                            <div className="grid grid-cols-[auto_1fr] gap-2 border-b border-black/10 pb-0.5">
                              <span className="text-gray-500 font-medium whitespace-nowrap">名称</span>
                              <span className="font-bold text-gray-900 whitespace-nowrap">{String(item.model || '-')}</span>
                            </div>
                            <div className="grid grid-cols-[auto_1fr] gap-2 border-b border-black/10 pb-0.5">
                              <span className="text-gray-500 font-medium whitespace-nowrap">{grainLabel}</span>
                              <span className="text-gray-800 whitespace-nowrap">{String(item.material || '-')}</span>
                            </div>
                            <div className="grid grid-cols-[auto_1fr] gap-2 border-b border-black/10 pb-0.5">
                              <span className="text-gray-500 font-medium whitespace-nowrap">サイズ</span>
                              <span className="text-gray-800 whitespace-nowrap">{item.size != null ? item.size : '-'}</span>
                            </div>
                            <div className="grid grid-cols-[auto_1fr] gap-2 border-b border-black/10 pb-0.5">
                              <span className="text-gray-500 font-medium whitespace-nowrap">在庫数</span>
                              <span className="text-gray-800 font-bold whitespace-nowrap">{item.quantity != null ? item.quantity : '-'}</span>
                            </div>
                            <div className="grid grid-cols-[auto_1fr] gap-2 border-b border-black/10 pb-0.5">
                              <span className="text-gray-500 font-medium whitespace-nowrap">価格</span>
                              <span className="text-gray-800 whitespace-nowrap">{item.unit_price != null && !isNaN(Number(item.unit_price)) ? `¥${Number(item.unit_price).toLocaleString()}` : '-'}</span>
                            </div>
                            <div className="grid grid-cols-[auto_1fr] gap-2">
                              <span className="text-gray-500 font-medium whitespace-nowrap">納期</span>
                              <span className="text-gray-800 whitespace-nowrap">{item.lead_time != null ? `${item.lead_time}日` : '-'}</span>
                            </div>
                            <div className="flex justify-end gap-2 mt-0.5 pt-1 border-t border-black/10">
                              {!isViewer && (
                                <>
                                  <button 
                                    onClick={() => onEdit(item.id)}
                                    className="p-1.5 text-gray-500 hover:text-brand-primary hover:bg-brand-primary/10 rounded-lg transition-colors border border-transparent hover:border-brand-primary/20"
                                    title="編集"
                                  >
                                    <Edit2 size={16} />
                                  </button>
                                  <button 
                                    onClick={() => onTransaction(item.id)}
                                    className="px-2 py-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors flex items-center gap-1 font-bold shadow-sm border border-emerald-200"
                                    title="入出庫処理"
                                  >
                                    <ArrowRightLeft size={14} />
                                    <span className="text-xs">入出庫</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
          {materialsList.length === 0 && (
            <tr>
              <td colSpan={suppliers.length + 1} className="p-12 text-center text-gray-500">
                表示するデータがありません
              </td>
            </tr>
          )}
        </tbody>
      </table>
      </div>
    </div>
  );
};
