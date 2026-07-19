import React from 'react';
import { LayoutDashboard, Package, Settings, History, PieChart } from 'lucide-react';
import { useInventoryStore } from '../../store/useInventoryStore';

interface SidebarProps {
  activeTab: 'dashboard' | 'history' | 'analytics' | 'settings';
  onTabChange: (tab: 'dashboard' | 'history' | 'analytics' | 'settings') => void;
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onTabChange, isOpen, onClose }) => {
  const role = useInventoryStore(state => state.currentUserRole);
  const isAdmin = role === 'admin';

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 xl:hidden transition-opacity"
          onClick={onClose}
        />
      )}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 h-screen flex flex-col transition-transform duration-300 xl:relative xl:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
      <div className="p-6 border-b border-gray-200">
        <h1 className="text-xl font-bold text-brand-accent flex items-center gap-2">
          <Package className="text-brand-primary" />
          <span>在庫管理システム</span>
        </h1>
      </div>
      <nav className="flex-1 p-4 space-y-2">
        <button 
          onClick={() => { onTabChange('dashboard'); onClose?.(); }}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-colors ${
            activeTab === 'dashboard' 
              ? 'bg-brand-primary/10 text-brand-primary' 
              : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          <LayoutDashboard size={20} />
          ダッシュボード
        </button>
        <button 
          onClick={() => { onTabChange('history'); onClose?.(); }}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-colors ${
            activeTab === 'history' 
              ? 'bg-brand-primary/10 text-brand-primary' 
              : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          <History size={20} />
          入出庫履歴
        </button>
        <button 
          onClick={() => { onTabChange('analytics'); onClose?.(); }}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-colors ${
            activeTab === 'analytics' 
              ? 'bg-brand-primary/10 text-brand-primary' 
              : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          <PieChart size={20} />
          分析・グラフ
        </button>
        {isAdmin && (
          <button 
            onClick={() => { onTabChange('settings'); onClose?.(); }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-colors ${
              activeTab === 'settings' 
                ? 'bg-brand-primary/10 text-brand-primary' 
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Settings size={20} />
            設定
          </button>
        )}
      </nav>
      <div className="p-4 border-t border-gray-200">
        <p className="text-xs text-gray-400 text-center">Version 1.0.0</p>
      </div>
    </aside>
    </>
  );
};
