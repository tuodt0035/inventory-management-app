import React, { useState } from 'react';
import { Settings, Shield, LayoutGrid, Database, Users, Save, Trash2, Plus } from 'lucide-react';
import { ColumnSettingsModal } from './ColumnSettingsModal';
import { MaterialTypeSettingsModal } from './MaterialTypeSettingsModal';
import { ImportModal } from './ImportModal';
import { useInventoryStore } from '../store/useInventoryStore';

export const SettingsPage: React.FC = () => {
  const [isColumnSettingsOpen, setIsColumnSettingsOpen] = useState(false);
  const [isMaterialTypeSettingsOpen, setIsMaterialTypeSettingsOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  
  const role = useInventoryStore(state => state.currentUserRole);
  const isAdmin = role === 'admin';

  // For Admin User Management
  const allowedUsers = useInventoryStore(state => state.allowedUsers);
  const updateAllowedUsers = useInventoryStore(state => state.updateAllowedUsers);
  const [users, setUsers] = useState<{email: string; role: string; name?: string}[]>([...allowedUsers]);



  // ユーザーの要望により、設定ページは管理者専用とする
  if (!isAdmin) {
    return (
      <div className="h-full flex items-center justify-center bg-neutral-light">
        <div className="bg-white p-8 rounded-xl shadow-sm text-center">
          <Settings className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-800 mb-2">アクセス権限がありません</h2>
          <p className="text-gray-500">
            設定ページは管理者（Admin）のみアクセス可能です。
          </p>
        </div>
      </div>
    );
  }

  // --- Handlers for User Management ---
  const handleAddUser = () => {
    setUsers([...users, { email: '', role: 'viewer', name: '' }]);
  };

  const handleRemoveUser = (index: number) => {
    const newUsers = [...users];
    newUsers.splice(index, 1);
    setUsers(newUsers);
  };

  const handleChangeUser = (index: number, field: 'email' | 'role' | 'name', value: string) => {
    const newUsers = [...users];
    newUsers[index] = { ...newUsers[index], [field]: value };
    setUsers(newUsers);
  };

  const handleSaveUsers = async () => {
    const validUsers = users.filter(u => u.email.trim() !== '');
    
    const hasAdmin = validUsers.some(u => u.role === 'admin');
    if (!hasAdmin) {
      alert('エラー: 管理者（Admin）を少なくとも1人は設定してください。');
      return;
    }

    try {
      await updateAllowedUsers(validUsers);
      alert('権限設定を保存しました。');
    } catch (e: any) {
      alert('保存に失敗しました: ' + e.message);
    }
  };



  return (
    <div className="h-full flex flex-col bg-neutral-light overflow-hidden max-w-4xl mx-auto w-full">
      <div className="mb-6 px-6 pt-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Settings className="text-brand-primary" />
          システム設定
        </h2>
        <p className="text-sm text-gray-500 mt-1">
          アプリケーションの表示や権限、データの管理を行います。
        </p>
      </div>

      <div className="space-y-6 flex-1 overflow-auto custom-scrollbar pb-10 px-6">
        
        {/* UI表示設定 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-6 border-b border-gray-200 bg-gray-50/50">
            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <LayoutGrid size={20} className="text-brand-primary" />
              UI・表示設定
            </h3>
          </div>
          <div className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-medium text-gray-900 text-base">テーブル項目の設定</h4>
                <p className="text-sm text-gray-500 mt-1 mb-4">
                  ダッシュボードの在庫一覧テーブルに表示する項目（列）の追加・削除・並び替えを行います。
                </p>
                <button
                  onClick={() => setIsColumnSettingsOpen(true)}
                  className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium shadow-sm flex items-center gap-2"
                >
                  <Settings size={16} />
                  項目の設定を開く
                </button>
              </div>
            </div>

            <div className="flex items-start justify-between mt-8 pt-8 border-t border-gray-100">
              <div>
                <h4 className="font-medium text-gray-900 text-base">資材タイプの設定</h4>
                <p className="text-sm text-gray-500 mt-1 mb-4">
                  ダッシュボードのフィルターや、資材登録時に選択できる「資材タイプ（PCD, CBNなど）」の追加・削除・並び替えを行います。
                </p>
                <button
                  onClick={() => setIsMaterialTypeSettingsOpen(true)}
                  className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium shadow-sm flex items-center gap-2"
                >
                  <Settings size={16} />
                  資材タイプの設定を開く
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 管理者専用設定 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-6 border-b border-gray-200 bg-gray-50/50">
            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Users className="text-brand-primary" />
              ユーザー権限管理
            </h3>
          </div>
          <div className="p-6">
            <p className="text-sm text-gray-500 mb-6">
              アプリにアクセスできるユーザーのメールアドレスと権限を設定します。
            </p>

            <div className="space-y-4 mb-6">
              {users.map((user, idx) => (
                <div key={idx} className="flex flex-wrap gap-4 items-center bg-gray-50 p-3 rounded-lg border border-gray-100">
                  <input
                    type="text"
                    placeholder="名前（任意）"
                    value={user.name || ''}
                    onChange={(e) => handleChangeUser(idx, 'name', e.target.value)}
                    className="flex-1 min-w-[120px] px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-brand-primary"
                  />
                  <input
                    type="email"
                    placeholder="メールアドレス"
                    value={user.email}
                    onChange={(e) => handleChangeUser(idx, 'email', e.target.value)}
                    className="flex-1 min-w-[160px] px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-brand-primary"
                  />
                  <select
                    value={user.role}
                    onChange={(e) => handleChangeUser(idx, 'role', e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-brand-primary bg-white"
                  >
                    <option value="admin">管理者 (Admin)</option>
                    <option value="editor">編集者 (Editor)</option>
                    <option value="viewer">閲覧者 (Viewer)</option>
                  </select>
                  <button
                    onClick={() => handleRemoveUser(idx)}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-md transition-colors"
                    title="削除"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-4">
              <button
                onClick={handleAddUser}
                className="flex items-center gap-2 text-brand-primary hover:text-brand-accent px-4 py-2 rounded-lg font-medium transition-colors"
              >
                <Plus size={18} />
                ユーザーを追加
              </button>
              
              <div className="flex-1"></div>

              <button
                onClick={handleSaveUsers}
                className="flex items-center gap-2 bg-brand-primary text-white px-6 py-2 rounded-lg font-medium hover:bg-brand-accent transition-colors shadow-sm disabled:opacity-50"
              >
                <Save size={18} />
                保存する
              </button>
            </div>
          </div>
        </div>



        <div className="bg-white rounded-xl shadow-sm border border-red-200 overflow-hidden">
          <div className="p-6 border-b border-red-100 bg-red-50/30">
            <h3 className="text-lg font-bold text-red-700 flex items-center gap-2">
              <Shield size={20} className="text-red-600" />
              データ管理（危険な操作）
            </h3>
          </div>
          <div className="p-6 space-y-8">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-medium text-gray-900 text-base">データインポート</h4>
                <p className="text-sm text-gray-500 mt-1 mb-4 leading-relaxed max-w-2xl">
                  ExcelまたはCSVファイルから資材データを一括登録・更新します。
                </p>
                <button 
                  onClick={() => setIsImportModalOpen(true)}
                  className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg font-medium hover:bg-gray-50 transition-colors shadow-sm"
                >
                  <Database size={18} />
                  インポート画面を開く
                </button>
              </div>
            </div>

            <div className="flex items-start justify-between pt-8 border-t border-red-100">
              <div>
                <h4 className="font-medium text-gray-900 text-base">全データ削除</h4>
                <p className="text-sm text-gray-500 mt-1 mb-4 leading-relaxed max-w-2xl">
                  登録されている<span className="font-bold text-red-600">すべての資材データと入出庫履歴を完全に削除</span>します。<br />
                  この操作は取り消すことができません。実行する前に必ずエクスポートしてバックアップを取ることをお勧めします。
                </p>
                <button 
                  onClick={async () => {
                    if (window.confirm('本当にすべてのデータを削除しますか？\nこの操作は取り消せません。')) {
                      const { useInventoryStore } = await import('../store/useInventoryStore');
                      await useInventoryStore.getState().deleteAllMaterials();
                      alert('すべてのデータを削除しました。');
                    }
                  }}
                  className="inline-flex items-center gap-2 bg-white border border-red-300 text-red-600 px-4 py-2 rounded-lg font-medium hover:bg-red-50 transition-colors shadow-sm"
                >
                  <Trash2 size={18} />
                  全データを削除する
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ColumnSettingsModal 
        isOpen={isColumnSettingsOpen} 
        onClose={() => setIsColumnSettingsOpen(false)} 
      />
      <MaterialTypeSettingsModal
        isOpen={isMaterialTypeSettingsOpen}
        onClose={() => setIsMaterialTypeSettingsOpen(false)}
      />
      <ImportModal 
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
      />
    </div>
  );
};
