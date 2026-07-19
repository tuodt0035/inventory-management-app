import { create } from 'zustand';
import { TransactionType } from '../types';
import type { Material, Transaction, ColumnDef } from '../types';
import { api } from '../services/api';

export interface AllowedUser {
  email: string;
  role: 'admin' | 'editor' | 'viewer';
  name?: string;
}

interface InventoryState {
  columns: ColumnDef[];
  materials: Material[];
  allowedUsers: AllowedUser[];
  materialTypes: string[];
  currentUserEmail: string | null;
  currentUserRole: 'admin' | 'editor' | 'viewer' | null;
  setCurrentUserRole: (email: string | null) => void;
  globalSearchTerm: string;
  setGlobalSearchTerm: (term: string) => void;
  isLoading: boolean;
  error: string | null;
  
  fetchData: () => Promise<void>;
  addColumn: (column: Omit<ColumnDef, 'id' | 'order'>) => Promise<void>;
  updateColumn: (id: string, data: Partial<ColumnDef>) => Promise<void>;
  deleteColumn: (id: string) => Promise<void>;
  reorderColumns: (startIndex: number, endIndex: number) => Promise<void>;
  saveAllColumns: (columns: ColumnDef[]) => Promise<void>;
  
  updateMaterialTypes: (types: string[]) => Promise<void>;
  addMaterialType: (type: string) => Promise<void>;
  removeMaterialType: (type: string) => Promise<void>;
  
  addMaterial: (material: Omit<Material, 'id' | 'created_at'>) => Promise<void>;
  updateMaterial: (id: string, data: Partial<Material>) => Promise<void>;
  deleteMaterial: (id: string) => Promise<void>;
  deleteAllMaterials: () => Promise<void>;
  addTransaction: (materialId: string, type: TransactionType, quantity: number, notes?: string, serial_number?: string) => Promise<void>;
  importData: (newColumns: Omit<ColumnDef, 'id' | 'order'>[], newMaterials: Record<string, any>[], overwrite?: boolean) => Promise<void>;
  updateAllowedUsers: (users: { email: string; role: string; name?: string }[]) => Promise<void>;
}

const defaultColumns: ColumnDef[] = [
  { id: 'order_alert', label: '発注アラート', type: 'status', width: 120, visible: true, order: 1 },
  { id: 'part_number', label: 'ID', type: 'text', width: 150, visible: true, order: 2 },
  { id: 'model', label: '型式', type: 'text', width: 150, visible: true, order: 3 },
  { id: 'size', label: 'サイズ', type: 'text', width: 150, visible: true, order: 4 },
  { id: 'supplier', label: 'サプライヤー', type: 'text', width: 150, visible: true, order: 5 },
  { id: 'storage_factory', label: '保管工場', type: 'text', width: 120, visible: true, order: 6 },
  { id: 'storage_location', label: '保管場所', type: 'text', width: 120, visible: true, order: 7 },
  { id: 'material_type', label: '資材タイプ', type: 'text', width: 120, visible: true, order: 8 },
  { id: 'material', label: '材質', type: 'text', width: 120, visible: true, order: 9 },
  { id: 'unit_price', label: '単価', type: 'number', width: 100, visible: true, order: 10 },
  { id: 'quantity', label: '現在在庫数', type: 'number', width: 120, visible: true, order: 11 },
  { id: 'total_price', label: '在庫金額', type: 'calculated', width: 120, visible: true, order: 12 },
  { id: 'min_stock', label: '最低在庫数', type: 'number', width: 120, visible: true, order: 13 },
  { id: 'notes', label: '備考', type: 'text', width: 200, visible: true, order: 14 },
  { id: 'last_transaction', label: '入出庫日_数量', type: 'text', width: 150, visible: true, order: 15 },
  { id: 'order_unit', label: '発注単位', type: 'number', width: 100, visible: true, order: 16 },
  { id: 'lead_time', label: '納期(日)', type: 'number', width: 100, visible: true, order: 17 },
  { id: 'transaction_person', label: '入出庫者', type: 'text', width: 120, visible: true, order: 18 },
  { id: 'drawing_photo', label: '簡易図/写真', type: 'text', width: 150, visible: true, order: 19 },
  { id: 'bond', label: 'ボンド', type: 'text', width: 100, visible: true, order: 20 },
  { id: 'diameter', label: '径', type: 'number', width: 80, visible: true, order: 21 },
  { id: 'width', label: '砥石巾', type: 'number', width: 80, visible: true, order: 22 },
  { id: 'hole_diameter', label: '穴径', type: 'number', width: 80, visible: true, order: 23 },
  { id: 'total_stock_unused', label: '在庫総数(未使用)', type: 'number', width: 150, visible: true, order: 24 },
  { id: 'in_use_count', label: '使用中数', type: 'number', width: 120, visible: true, order: 25 },
  { id: 'ordering_amount', label: '現在発注中/納品枚数', type: 'text', width: 180, visible: true, order: 26 },
  { id: 'availability_color', label: '入手性状況(カラー)', type: 'text', width: 150, visible: true, order: 27 },
];

export const useInventoryStore = create<InventoryState>((set, get) => ({
  columns: [],
  materials: [],
  allowedUsers: [],
  materialTypes: [],
  currentUserEmail: null,
  currentUserRole: null,
  setCurrentUserRole: (email) => {
    set({ currentUserEmail: email });
    if (!email) {
      set({ currentUserRole: null });
      return;
    }
    const users = get().allowedUsers;
    const user = users.find(u => u.email === email.trim().toLowerCase());
    set({ currentUserRole: user ? user.role : 'viewer' });
  },
  globalSearchTerm: '',
  setGlobalSearchTerm: (term) => set({ globalSearchTerm: term }),
  isLoading: false,
  error: null,

  fetchData: async () => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.getAllData();
      
      const rawMaterials: any[] = data.materials || [];
      const rawColumns: any[] = data.columns || [];
      const rawTransactions: any[] = data.transactions || [];
      const rawAllowedUsers: any[] = data.allowed_users || [];
      const rawMaterialTypes: any[] = data.material_types || [];

      // Extract emails and roles
      const allowedUsers: AllowedUser[] = rawAllowedUsers
        .filter(u => typeof u.email === 'string' && u.email.trim() !== '')
        .map(u => {
          const roleStr = String(u.role || '').toLowerCase().trim();
          let role: 'admin' | 'editor' | 'viewer' = 'editor'; // default to editor
          if (roleStr === 'admin') role = 'admin';
          if (roleStr === 'viewer') role = 'viewer';
          return {
            email: u.email.trim().toLowerCase(),
            role,
            name: u.name || ''
          };
        });

      let materialTypes: string[] = [];
      if (rawMaterialTypes.length > 0) {
        materialTypes = rawMaterialTypes.map(mt => mt.name || mt).filter(name => typeof name === 'string' && name.trim() !== '');
      }
      if (materialTypes.length === 0) {
        materialTypes = ['PCD', 'CBN', 'MCD', 'PCVD', 'MCVD', '超硬', '砥石', '工具', '治具', 'その他'];
      }

      let cols = rawColumns.map(c => ({
        ...c,
        width: Number(c.width),
        visible: String(c.visible) === 'true',
        order: Number(c.order)
      })).sort((a, b) => a.order - b.order);

      if (cols.length === 0) {
        cols = defaultColumns;
      } else {
        let migrated = false;
        
        // Migration: Rename "品番" to "ID"
        const partNumberCol = cols.find(c => c.id === 'part_number');
        if (partNumberCol && partNumberCol.label === '品番') {
          partNumberCol.label = 'ID';
          migrated = true;
        }

        // Migration: Rename "幅" to "砥石巾"
        const widthCol = cols.find(c => c.id === 'width');
        if (widthCol && widthCol.label !== '砥石巾') {
          widthCol.label = '砥石巾';
          migrated = true;
        }

        // Migration: Inject "size" column after "model" if missing
        if (!cols.find(c => c.id === 'size')) {
          const modelIndex = cols.findIndex(c => c.id === 'model');
          const insertIndex = modelIndex !== -1 ? modelIndex + 1 : 3;
          
          const sizeCol: ColumnDef = { id: 'size', label: 'サイズ', type: 'text', width: 150, visible: true, order: 0 };
          cols.splice(insertIndex, 0, sizeCol);
          
          // Re-normalize orders
          cols.forEach((c, index) => {
            c.order = index + 1;
          });
          
          migrated = true;
        }
        
        // Asynchronously save back to Firebase so it persists
        if (migrated) {
          api.updateColumns(cols).catch(err => console.error("Failed to save migrated columns:", err));
        }
      }

      const txMap = new Map<string, Transaction[]>();
      rawTransactions.forEach(t => {
        const tx = {
          ...t,
          quantity: Number(t.quantity)
        };
        if (!txMap.has(t.material_id)) txMap.set(t.material_id, []);
        txMap.get(t.material_id)!.push(tx);
      });

      const mats = rawMaterials.map(m => ({
        ...m,
        quantity: Number(m.quantity) || 0,
        min_stock: Number(m.min_stock) || 0,
        unit_price: Number(m.unit_price) || 0,
        order_unit: Number(m.order_unit) || 0,
        lead_time: Number(m.lead_time) || 0,
        diameter: m.diameter ? Number(m.diameter) : undefined,
        width: m.width ? Number(m.width) : undefined,
        hole_diameter: m.hole_diameter ? Number(m.hole_diameter) : undefined,
        total_stock_unused: m.total_stock_unused ? Number(m.total_stock_unused) : undefined,
        in_use_count: m.in_use_count ? Number(m.in_use_count) : undefined,
        transactions: txMap.get(String(m.id)) || []
      }));

      set({ materials: mats, columns: cols, allowedUsers, materialTypes, isLoading: false });
    } catch (e: any) {
      console.error(e);
      set({ error: e.message || 'データ取得に失敗しました', isLoading: false });
      set(state => ({ columns: state.columns.length > 0 ? state.columns : defaultColumns }));
    }
  },
  
  updateMaterialTypes: async (types) => {
    set({ isLoading: true, error: null });
    try {
      const payload = types.map(name => ({ name }));
      await api.updateMaterialTypes(payload);
      set({ materialTypes: types, isLoading: false });
    } catch (e: any) {
      console.error(e);
      set({ error: e.message || '資材タイプの更新に失敗しました', isLoading: false });
      throw e;
    }
  },

  addMaterialType: async (type) => {
    set({ isLoading: true, error: null });
    try {
      const newTypes = [...get().materialTypes, type];
      await api.updateMaterialTypes(newTypes.map(name => ({ name })));
      set({ materialTypes: newTypes, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  removeMaterialType: async (type) => {
    set({ isLoading: true, error: null });
    try {
      const { materialTypes } = get();
      const newTypes = materialTypes.filter(t => t !== type);
      await api.updateMaterialTypes(newTypes.map(name => ({ name })));
      set({ materialTypes: newTypes, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },
  
  addColumn: async (columnData) => {
    set({ isLoading: true, error: null });
    try {
      const { columns } = get();
      const newColumn: ColumnDef = {
        ...columnData,
        id: `col_${Math.random().toString(36).substring(7)}`,
        order: columns.length + 1
      };
      const newColumns = [...columns, newColumn];
      await api.updateColumns(newColumns);
      set({ columns: newColumns, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  updateColumn: async (id, data) => {
    set({ isLoading: true, error: null });
    try {
      const { columns } = get();
      const newColumns = columns.map(c => c.id === id ? { ...c, ...data } : c);
      await api.updateColumns(newColumns);
      set({ columns: newColumns, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  deleteColumn: async (id) => {
    set({ isLoading: true, error: null });
    try {
      const { columns } = get();
      const newColumns = columns.filter(c => c.id !== id);
      await api.updateColumns(newColumns);
      set({ columns: newColumns, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  reorderColumns: async (startIndex, endIndex) => {
    set({ isLoading: true, error: null });
    try {
      const { columns } = get();
      const newColumns = Array.from(columns).sort((a, b) => a.order - b.order);
      const [removed] = newColumns.splice(startIndex, 1);
      newColumns.splice(endIndex, 0, removed);
      
      newColumns.forEach((c, index) => {
        c.order = index + 1;
      });
      await api.updateColumns(newColumns);
      set({ columns: newColumns, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  saveAllColumns: async (columnsToSave) => {
    set({ isLoading: true, error: null });
    try {
      await api.updateColumns(columnsToSave);
      set({ columns: columnsToSave, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
      throw e;
    }
  },

  addMaterial: async (materialData) => {
    set({ isLoading: true, error: null });
    try {
      const { materials } = get();
      const newMaterial: Material = {
        ...materialData,
        id: Math.random().toString(36).substring(7),
        created_at: new Date().toISOString(),
        transactions: []
      };
      
      // Remove transactions and initial_stock before saving to row
      const { transactions, initial_stock, ...dbMaterial } = newMaterial as any;
      
      const cleanDbMaterial = Object.fromEntries(
        Object.entries(dbMaterial).filter(([_, v]) => v !== undefined)
      ) as Material;
      
      await api.addMaterial(cleanDbMaterial);
      
      // Add the new material to local state without initial_stock
      set({ materials: [...materials, { ...cleanDbMaterial, transactions: [] } as Material], isLoading: false });

      // 初期入庫数の指定がある場合、入庫トランザクションを作成
      if (initial_stock && Number(initial_stock) > 0) {
        await get().addTransaction(
          newMaterial.id,
          TransactionType.IN,
          Number(initial_stock),
          '初期入庫',
          newMaterial.active_serial_numbers
        );
      }
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  updateMaterial: async (id, data) => {
    set({ isLoading: true, error: null });
    try {
      const { materials, columns } = get();
      const oldMaterial = materials.find(m => m.id === id);
      
      const changes: string[] = [];
      if (oldMaterial) {
        Object.keys(data).forEach(key => {
          if (key === 'transactions' || key === 'id' || key === 'created_at' || key === 'updated_at') return;
          const oldVal = oldMaterial[key];
          const newVal = (data as any)[key];
          
          if (oldVal !== newVal && (oldVal !== undefined || newVal !== '')) {
            const col = columns.find(c => c.id === key);
            const label = col ? col.label : (key === 'material_type' ? '資材タイプ' : key);
            const oldStr = oldVal === undefined || oldVal === '' ? '空' : oldVal;
            const newStr = newVal === undefined || newVal === '' ? '空' : newVal;
            changes.push(`${label}: ${oldStr} → ${newStr}`);
          }
        });
      }

      // Optimistic update
      const updatedMaterials = materials.map(m => m.id === id ? { ...m, ...data } : m);
      set({ materials: updatedMaterials });
      
      // Remove transactions before saving to row
      const { transactions, ...dbData } = data as any;
      
      const cleanDbData = Object.fromEntries(
        Object.entries(dbData).filter(([_, v]) => v !== undefined)
      );
      
      await api.updateMaterial(id, cleanDbData);
      
      set({ isLoading: false });

      if (changes.length > 0) {
        await get().addTransaction(id, TransactionType.EDIT, 0, `【編集】 ${changes.join(', ')}`);
      }
    } catch (e: any) {
      // Refresh to rollback on error
      await get().fetchData();
      set({ error: e.message, isLoading: false });
    }
  },

  deleteMaterial: async (id) => {
    set({ isLoading: true, error: null });
    try {
      const { materials } = get();
      set({ materials: materials.filter(m => m.id !== id) });
      
      await api.deleteMaterial(id);
      set({ isLoading: false });
    } catch (e: any) {
      await get().fetchData();
      set({ error: e.message, isLoading: false });
    }
  },

  addTransaction: async (materialId, type, quantity, notes, serial_number) => {
    set({ isLoading: true, error: null });
    try {
      const { materials, currentUserEmail, allowedUsers } = get();
      
      let currentUserName = '';
      if (currentUserEmail) {
        const user = allowedUsers.find(u => u.email === currentUserEmail.trim().toLowerCase());
        if (user && user.name) {
          currentUserName = user.name;
        }
      }
      
      const newTransaction: Transaction = {
        id: Math.random().toString(36).substring(7),
        material_id: materialId,
        type,
        quantity,
        notes,
        serial_number,
        date: new Date().toISOString(),
        user_email: currentUserEmail || undefined,
        user_name: currentUserName || undefined
      };
      
      const targetMaterial = materials.find(m => m.id === materialId);
      if (!targetMaterial) throw new Error('Material not found');

      let newQuantity = targetMaterial.quantity || 0;
      let activeSerialsStr = targetMaterial.active_serial_numbers || '';
      let activeSerials = activeSerialsStr ? activeSerialsStr.split(',').map(s => s.trim()) : [];

      if (type === TransactionType.IN) {
        newQuantity += quantity;
        if (serial_number) {
          // Add serial numbers (could be comma separated)
          const newSerials = serial_number.split(',').map(s => s.trim()).filter(s => s);
          activeSerials = [...activeSerials, ...newSerials];
        }
      } else if (type === TransactionType.OUT) {
        newQuantity = Math.max(0, newQuantity - quantity);
        if (serial_number) {
          // Remove selected serial numbers
          const removedSerials = serial_number.split(',').map(s => s.trim()).filter(s => s);
          activeSerials = activeSerials.filter(s => !removedSerials.includes(s));
        }
      } else if (type === TransactionType.ADJUSTMENT) {
        newQuantity = quantity;
        // In adjustment, we don't automatically add/remove serial numbers based on this simple form
      }
      
      const newActiveSerialsStr = activeSerials.join(', ');
      
      // Update local state first
      const updatedMaterials = materials.map(m => {
        if (m.id === materialId) {
          return {
            ...m,
            quantity: newQuantity,
            active_serial_numbers: newActiveSerialsStr,
            transactions: [...(m.transactions || []), newTransaction]
          };
        }
        return m;
      });
      set({ materials: updatedMaterials });

      // Save to DB
      const cleanNewTransaction = Object.fromEntries(
        Object.entries(newTransaction).filter(([_, v]) => v !== undefined)
      ) as Transaction;
      
      await api.addTransaction(cleanNewTransaction);
      if (type !== TransactionType.EDIT) {
        await api.updateMaterial(materialId, { quantity: newQuantity, active_serial_numbers: newActiveSerialsStr });
      }
      
      set({ isLoading: false });
    } catch (e: any) {
      await get().fetchData();
      set({ error: e.message, isLoading: false });
    }
  },

  deleteAllMaterials: async () => {
    set({ isLoading: true, error: null });
    try {
      await api.deleteAllMaterials();
      set({ materials: [], isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  importData: async (newColumnsData, newMaterialsData, overwrite = false) => {
    set({ isLoading: true, error: null });
    try {
      const { columns, materials } = get();
      
      if (overwrite) {
        await api.deleteAllMaterials();
      }

      const currentMaxOrder = columns.reduce((max, col) => Math.max(max, col.order), 0);
      
      const addedColumns = newColumnsData.map((col, index) => {
        const id = `col_${Math.random().toString(36).substring(7)}`;
        // @ts-ignore
        const tempId = col._tempId;
        return {
          ...col,
          id,
          order: currentMaxOrder + index + 1,
          _tempId: tempId
        };
      });

      const finalColumns = [...columns, ...addedColumns.map(c => {
        const { _tempId, ...rest } = c;
        return rest as ColumnDef;
      })];

      const tempIdMap: Record<string, string> = {};
      addedColumns.forEach(c => {
        if (c._tempId) tempIdMap[c._tempId] = c.id;
      });

      const addedMaterials = newMaterialsData.map(m => {
        const id = `mat_${Math.random().toString(36).substring(7)}`;
        
        const mappedMaterial: any = {
          id,
          created_at: new Date().toISOString(),
          transactions: []
        };
        
        Object.entries(m).forEach(([key, value]) => {
          const realKey = tempIdMap[key] || key;
          mappedMaterial[realKey] = value;
        });

        return {
          ...mappedMaterial,
          quantity: Number(mappedMaterial.quantity) || 0,
          min_stock: Number(mappedMaterial.min_stock) || 0,
          unit_price: Number(mappedMaterial.unit_price) || 0
        };
      });

      const finalMaterials = overwrite ? addedMaterials as Material[] : [...materials, ...addedMaterials as Material[]];

      // update local state
      set({ columns: finalColumns, materials: finalMaterials });
      
      // sync to DB
      await api.updateColumns(finalColumns);
      
      if (addedMaterials.length > 0) {
        // Remove transactions array before sending to GAS
        const dbMaterials = addedMaterials.map(m => {
          const { transactions, ...rest } = m;
          return rest;
        });
        await api.importMaterials(dbMaterials as Material[]);
      }
      
      set({ isLoading: false });
    } catch (e: any) {
      await get().fetchData();
      set({ error: e.message, isLoading: false });
    }
  },

  updateAllowedUsers: async (users) => {
    set({ isLoading: true, error: null });
    try {
      await api.updateAllowedUsers(users);
      set({ allowedUsers: users as any, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
      throw e;
    }
  }
}));
