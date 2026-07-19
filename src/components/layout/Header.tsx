import React, { useEffect, useState } from 'react';
import { Bell, User, Search, LogOut, Menu } from 'lucide-react';
import { auth } from '../../services/firebase';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import type { User as FirebaseUser } from 'firebase/auth';
import { useInventoryStore } from '../../store/useInventoryStore';

interface HeaderProps {
  onMenuClick?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onMenuClick }) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const { currentUserRole, globalSearchTerm, setGlobalSearchTerm } = useInventoryStore();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    try {
      sessionStorage.removeItem('isPasswordVerified');
      await signOut(auth);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const roleDisplay: Record<'admin' | 'editor' | 'viewer', string> = {
    admin: '管理者',
    editor: '編集者',
    viewer: '閲覧者'
  };

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 md:px-6 sticky top-0 z-10">
      <div className="flex items-center flex-1 max-w-lg gap-3">
        {onMenuClick && (
          <button 
            onClick={onMenuClick}
            className="p-2 -ml-2 text-gray-500 hover:bg-gray-100 rounded-lg xl:hidden transition-colors"
            title="メニューを開く"
          >
            <Menu size={24} />
          </button>
        )}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            value={globalSearchTerm}
            onChange={(e) => setGlobalSearchTerm(e.target.value)}
            placeholder="全体から検索..."
            className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all"
          />
        </div>
      </div>
      <div className="flex items-center gap-4">
        <button className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-full transition-colors relative">
          <Bell size={20} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full"></span>
        </button>
        <div className="h-8 w-px bg-gray-200"></div>
        
        <div className="flex items-center gap-2 px-3 py-1.5">
          <div className="w-8 h-8 bg-brand-primary/10 rounded-full flex items-center justify-center text-brand-primary">
            <User size={18} />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-medium text-gray-700 max-w-[150px] truncate leading-tight">
              {user?.email || 'Guest'}
            </span>
            <span className="text-[10px] bg-brand-primary/10 text-brand-primary font-bold px-1.5 py-0.5 rounded-sm mt-0.5 w-max">
              {currentUserRole ? roleDisplay[currentUserRole] : 'Role is null'}
            </span>
          </div>
        </div>

        <button 
          onClick={handleLogout}
          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors ml-2"
          title="ログアウト"
        >
          <LogOut size={20} />
        </button>
      </div>
    </header>
  );
};
