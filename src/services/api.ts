import { collection, doc, getDocs, getDoc, setDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import type { Material, Transaction, ColumnDef } from '../types';



// ==========================================
// Firestore API
// ==========================================

export const api = {
  getAllData: async () => {
    try {
      const allowedUsersSnapshot = await getDocs(collection(db, 'allowed_users'));
      const allowed_users = allowedUsersSnapshot.docs.map(doc => ({ email: doc.id, ...doc.data() }));

      let materialsWithTransactions: any[] = [];
      let columns: any[] = [];
      let transactions: any[] = [];
      let material_types: any[] = [];

      try {
        const materialsSnapshot = await getDocs(collection(db, 'materials'));
        const transactionsSnapshot = await getDocs(collection(db, 'transactions'));
        
        const materials = materialsSnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        transactions = transactionsSnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        
        materialsWithTransactions = materials.map((m: any) => ({
          ...m,
          transactions: transactions.filter(t => t.material_id === m.id)
        }));

        const configColumnsSnapshot = await getDoc(doc(db, 'config', 'columns'));
        const configTypesSnapshot = await getDoc(doc(db, 'config', 'material_types'));

        columns = configColumnsSnapshot.exists() ? configColumnsSnapshot.data().columns || [] : [];
        material_types = configTypesSnapshot.exists() ? configTypesSnapshot.data().types || [] : [];
      } catch (permissionError) {
        // If we fail here, it's likely a permission error because they aren't in allowed_users.
        // We just swallow it so we can return the allowed_users list for the frontend to check.
        console.warn('Failed to fetch data collections (likely permission denied).', permissionError);
      }

      return {
        materials: materialsWithTransactions,
        columns,
        transactions,
        material_types,
        allowed_users
      };
    } catch (e: any) {
      console.error('Firestore Error:', e);
      throw e;
    }
  },
  
  addMaterial: async (material: Material) => {
    // material.id already generated in frontend
    await setDoc(doc(db, 'materials', material.id), material);
    return { success: true };
  },
  
  importMaterials: async (materials: Material[]) => {
    // Basic chunking for batch (max 500 writes)
    const chunkSize = 400;
    for (let i = 0; i < materials.length; i += chunkSize) {
      const chunk = materials.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      chunk.forEach(material => {
        batch.set(doc(db, 'materials', material.id), material);
      });
      await batch.commit();
    }
    return { success: true };
  },
  
  updateMaterial: async (id: string, materialData: Partial<Material>) => {
    await updateDoc(doc(db, 'materials', id), materialData);
    return { success: true };
  },
  
  deleteMaterial: async (id: string) => {
    await deleteDoc(doc(db, 'materials', id));
    return { success: true };
  },
  
  deleteAllMaterials: async () => {
    // Note: To truly wipe collections safely in Firestore client-side, we read then delete in batches.
    const materialsSnap = await getDocs(collection(db, 'materials'));
    const transactionsSnap = await getDocs(collection(db, 'transactions'));
    
    let batch = writeBatch(db);
    let count = 0;
    
    const docsToDelete = [...materialsSnap.docs, ...transactionsSnap.docs];
    
    for (const d of docsToDelete) {
      batch.delete(d.ref);
      count++;
      if (count === 400) {
        await batch.commit();
        batch = writeBatch(db);
        count = 0;
      }
    }
    if (count > 0) {
      await batch.commit();
    }
    return { success: true };
  },
  
  addTransaction: async (transaction: Transaction) => {
    await setDoc(doc(db, 'transactions', transaction.id), transaction);
    return { success: true };
  },
  
  updateColumns: async (columns: ColumnDef[]) => {
    await setDoc(doc(db, 'config', 'columns'), { columns });
    return { success: true };
  },
  
  updateMaterialTypes: async (types: { name: string }[]) => {
    await setDoc(doc(db, 'config', 'material_types'), { types });
    return { success: true };
  },

  updateAllowedUsers: async (users: { email: string; role: string; name?: string }[]) => {
    const currentUsers = await getDocs(collection(db, 'allowed_users'));
    let batch = writeBatch(db);
    currentUsers.docs.forEach(d => batch.delete(d.ref));
    
    users.forEach(u => {
      const ref = doc(db, 'allowed_users', u.email.toLowerCase());
      batch.set(ref, { role: u.role, name: u.name || '' });
    });
    
    await batch.commit();
    return { success: true };
  },

  setInitialized: async () => {
    await setDoc(doc(db, 'config', 'initialized'), { initialized: true });
    return { success: true };
  }
};
