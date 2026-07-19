export interface ColumnDef {
  id: string;
  label: string;
  type: 'text' | 'number' | 'status' | 'calculated';
  width: number;
  visible: boolean;
  order: number;
}

export interface Material {
  id: string;
  transactions?: Transaction[];
  active_serial_numbers?: string; // Comma separated string for GAS compatibility
  [key: string]: any; // Dynamic fields
}

export const TransactionType = {
  IN: 'IN',
  OUT: 'OUT',
  ADJUSTMENT: 'ADJUSTMENT',
  EDIT: 'EDIT'
} as const;

export type TransactionType = typeof TransactionType[keyof typeof TransactionType];

export interface Transaction {
  id: string;
  material_id: string;
  type: TransactionType;
  quantity: number;
  notes?: string;
  serial_number?: string;
  date: string;
  user_email?: string;
  user_name?: string;
}
