import React, { useMemo, useState } from 'react';
import { useInventoryStore } from '../store/useInventoryStore';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import { TrendingUp, AlertTriangle, Package, DollarSign } from 'lucide-react';


export const AnalyticsPage: React.FC = () => {
  const allMaterials = useInventoryStore(state => state.materials);
  const materialTypes = useInventoryStore(state => state.materialTypes);
  const displayMaterialTypes = useMemo(() => ['全て', ...materialTypes], [materialTypes]);
  const [selectedType, setSelectedType] = useState<string>('全て');
  const [transactionTimeGroup, setTransactionTimeGroup] = useState<'month' | 'quarter' | 'year'>('month');

  const materials = useMemo(() => {
    if (selectedType === '全て') return allMaterials;
    return allMaterials.filter(m => m.material_type === selectedType);
  }, [allMaterials, selectedType]);

  // 1. サマリーデータの計算
  const summary = useMemo(() => {
    let totalValue = 0;
    let totalItems = materials.length;
    let alertCount = 0;

    materials.forEach(m => {
      totalValue += (m.unit_price || 0) * (m.quantity || 0);
      if ((m.quantity || 0) <= (m.min_stock || 0)) {
        alertCount++;
      }
    });

    return { totalValue, totalItems, alertCount };
  }, [materials]);

  // 2. 在庫金額トップ5
  const topValueMaterials = useMemo(() => {
    return [...materials]
      .map(m => ({
        name: m.model || m.part_number || 'Unknown',
        value: (m.unit_price || 0) * (m.quantity || 0)
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [materials]);

  // 3. メーカー別割合
  const supplierData = useMemo(() => {
    const counts: Record<string, number> = {};
    materials.forEach(m => {
      const sup = m.supplier || '未設定';
      counts[sup] = (counts[sup] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [materials]);

  // 4. 資材タイプ別割合
  const typeData = useMemo(() => {
    const counts: Record<string, number> = {};
    materials.forEach(m => {
      const type = m.material_type || '未設定';
      counts[type] = (counts[type] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [materials]);

  // メーカー別 在庫金額割合
  const supplierValueData = useMemo(() => {
    const values: Record<string, number> = {};
    materials.forEach(m => {
      const sup = m.supplier || '未設定';
      const unitPrice = Number(m.unit_price) || 0;
      const quantity = Number(m.quantity) || 0;
      const val = unitPrice * quantity;
      values[sup] = (values[sup] || 0) + val;
    });
    const result = Object.entries(values)
      .filter(([_, value]) => value > 0 && !isNaN(value))
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
    return result.length > 0 ? result : [{ name: 'データなし', value: 1 }];
  }, [materials]);

  // 資材タイプ別 在庫金額割合
  const typeValueData = useMemo(() => {
    const values: Record<string, number> = {};
    materials.forEach(m => {
      const type = m.material_type || '未設定';
      const unitPrice = Number(m.unit_price) || 0;
      const quantity = Number(m.quantity) || 0;
      const val = unitPrice * quantity;
      values[type] = (values[type] || 0) + val;
    });
    const result = Object.entries(values)
      .filter(([_, value]) => value > 0 && !isNaN(value))
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
    return result.length > 0 ? result : [{ name: 'データなし', value: 1 }];
  }, [materials]);

  // 5. 入出庫推移
  const transactionData = useMemo(() => {
    const groupedData: Record<string, { label: string, in: number, out: number }> = {};
    
    materials.forEach(m => {
      (m.transactions || []).forEach(tx => {
        if (!tx.date) return;
        const d = new Date(tx.date);
        if (isNaN(d.getTime())) return;
        
        let label = '';
        if (transactionTimeGroup === 'month') {
          label = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
        } else if (transactionTimeGroup === 'quarter') {
          // Q1=1-3, Q2=4-6, Q3=7-9, Q4=10-12
          const quarter = Math.floor(d.getMonth() / 3) + 1;
          label = `${d.getFullYear()} Q${quarter}`;
        } else if (transactionTimeGroup === 'year') {
          label = `${d.getFullYear()}年`;
        }
        
        if (!groupedData[label]) {
          groupedData[label] = { label, in: 0, out: 0 };
        }
        
        if (tx.type === 'IN') {
          groupedData[label].in += tx.quantity;
        } else if (tx.type === 'OUT') {
          groupedData[label].out += tx.quantity;
        }
      });
    });

    return Object.values(groupedData).sort((a, b) => a.label.localeCompare(b.label));
  }, [materials, transactionTimeGroup]);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d', '#ffc658'];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">分析・グラフ</h1>
          <p className="text-gray-500 mt-1">現在の在庫状況の集計・可視化</p>
        </div>
        <div className="flex items-center flex-wrap gap-2">
          <span className="text-sm font-medium text-gray-700 mr-2">資材タイプ:</span>
          {displayMaterialTypes.map(type => (
            <button
              key={type}
              onClick={() => setSelectedType(type)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors border ${
                selectedType === type
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-white text-gray-700 border-gray-200 hover:border-blue-400 hover:text-blue-600'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* サマリーカード */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex items-center">
          <div className="p-4 bg-emerald-100 rounded-full text-emerald-600 mr-4">
            <DollarSign size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">総在庫金額</p>
            <p className="text-2xl font-bold text-gray-900">
              ¥{summary.totalValue.toLocaleString()}
            </p>
          </div>
        </div>
        
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex items-center">
          <div className="p-4 bg-blue-100 rounded-full text-blue-600 mr-4">
            <Package size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">登録資材数</p>
            <p className="text-2xl font-bold text-gray-900">
              {summary.totalItems.toLocaleString()} <span className="text-sm font-normal text-gray-500">種類</span>
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex items-center">
          <div className="p-4 bg-orange-100 rounded-full text-orange-600 mr-4">
            <AlertTriangle size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">発注アラート対象</p>
            <p className="text-2xl font-bold text-gray-900">
              {summary.alertCount.toLocaleString()} <span className="text-sm font-normal text-gray-500">件</span>
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 在庫金額トップ5 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
            <TrendingUp size={20} className="text-brand-primary" />
            在庫金額 トップ5
          </h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topValueMaterials} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                <XAxis type="number" tickFormatter={(value: any) => `¥${Number(value).toLocaleString()}`} />
                <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 12 }} />
                <RechartsTooltip formatter={(value: any) => `¥${Number(value).toLocaleString()}`} />
                <Bar dataKey="value" fill="#0ea5e9" radius={[0, 4, 4, 0]} name="在庫金額" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* メーカー別割合 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
            <Package size={20} className="text-brand-primary" />
            メーカー別 資材数割合
          </h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={supplierData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  fill="#8884d8"
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, percent }) => {
                    if (!name) return '';
                    return `${name} ${((percent || 0) * 100).toFixed(0)}%`;
                  }}
                >
                  {supplierData.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 資材タイプ別割合 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
            <Package size={20} className="text-brand-primary" />
            資材タイプ別 資材数割合
          </h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={typeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  fill="#8884d8"
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, percent }) => {
                    if (!name) return '';
                    return `${name} ${((percent || 0) * 100).toFixed(0)}%`;
                  }}
                >
                  {typeData.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* メーカー別 在庫金額割合 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
            <DollarSign size={20} className="text-brand-primary" />
            メーカー別 在庫金額割合
          </h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={supplierValueData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  fill="#8884d8"
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, percent }) => {
                    if (!name) return '';
                    return `${name} ${((percent || 0) * 100).toFixed(0)}%`;
                  }}
                >
                  {supplierValueData.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip formatter={(value: any) => `¥${Number(value).toLocaleString()}`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 資材タイプ別 在庫金額割合 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
            <DollarSign size={20} className="text-brand-primary" />
            資材タイプ別 在庫金額割合
          </h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={typeValueData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  fill="#8884d8"
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, percent }) => {
                    if (!name) return '';
                    return `${name} ${((percent || 0) * 100).toFixed(0)}%`;
                  }}
                >
                  {typeValueData.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip formatter={(value: any) => `¥${Number(value).toLocaleString()}`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 入出庫推移 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <TrendingUp size={20} className="text-brand-primary" />
              入出庫推移
            </h2>
            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
              <button 
                onClick={() => setTransactionTimeGroup('month')}
                className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${transactionTimeGroup === 'month' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
              >月別</button>
              <button 
                onClick={() => setTransactionTimeGroup('quarter')}
                className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${transactionTimeGroup === 'quarter' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
              >四半期</button>
              <button 
                onClick={() => setTransactionTimeGroup('year')}
                className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${transactionTimeGroup === 'year' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
              >年度別</button>
            </div>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={transactionData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" />
                <YAxis />
                <RechartsTooltip />
                <Legend />
                <Bar dataKey="in" name="入庫" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="out" name="出庫" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>
    </div>
  );
};
