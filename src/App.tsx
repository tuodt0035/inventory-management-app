import { useEffect, useState } from 'react';
import { Layout } from './components/layout/Layout';
import { Dashboard } from './components/Dashboard';
import { TransactionHistory } from './components/TransactionHistory';
import { SettingsPage } from './components/SettingsPage';
import { AnalyticsPage } from './components/AnalyticsPage';
import { Login } from './components/Login';

import { useInventoryStore } from './store/useInventoryStore';
import { auth } from './services/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { Loader2, ShieldAlert } from 'lucide-react';

function App() {
  const { fetchData, isLoading, error, allowedUsers, setCurrentUserRole } = useInventoryStore();
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'history' | 'analytics' | 'settings'>('dashboard');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      
      if (currentUser) {
        fetchData();
      }
    });

    return () => unsubscribe();
  }, [fetchData]);

  const isAllowed = user ? allowedUsers.some(u => u.email === user?.email) : false;


  useEffect(() => {
    if (user && user.email && isAllowed) {
      setCurrentUserRole(user.email);
    }
  }, [user, isAllowed, setCurrentUserRole]);

  // 初期認証チェック中
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-brand-primary animate-spin" />
      </div>
    );
  }

  // 未ログイン時
  if (!user) {
    return <Login onLoginSuccess={() => {}} />;
  }

  // ログイン済みだが、データ（許可リスト）の取得が終わっていない場合
  if (isLoading && allowedUsers.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <Loader2 className="w-10 h-10 text-brand-primary animate-spin mb-4" />
        <p className="text-brand-primary font-bold">データを読み込み中...</p>
      </div>
    );
  }



  if (!isAllowed) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 text-center">
        <div className="bg-white p-8 rounded-xl shadow-lg max-w-md w-full space-y-6">
          <ShieldAlert className="w-16 h-16 text-red-500 mx-auto" />
          <h1 className="text-xl font-bold text-slate-800">アクセス権限がありません</h1>
          <p className="text-slate-600 text-sm">
            ログイン中のアカウント（{user.email}）は、このアプリの利用を許可されていません。
          </p>
          <button
            onClick={() => {
              signOut(auth);
            }}
            className="w-full bg-slate-800 text-white py-3 rounded-lg hover:bg-slate-700 transition-colors"
          >
            別のアカウントでログイン
          </button>
        </div>
      </div>
    );
  }


  return (
    <>
      <Layout activeTab={activeTab} onTabChange={setActiveTab}>
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'history' && <TransactionHistory />}
        {activeTab === 'analytics' && <AnalyticsPage />}
        {activeTab === 'settings' && <SettingsPage />}
      </Layout>
      
      {/* 画面操作中のバックグラウンド通信用ローダー */}
      {isLoading && (
        <div className="fixed inset-0 bg-white/60 backdrop-blur-sm z-[100] flex flex-col items-center justify-center">
          <Loader2 className="w-10 h-10 text-brand-primary animate-spin mb-4" />
          <p className="text-brand-primary font-bold text-lg">クラウドと通信中...</p>
        </div>
      )}

      {error && (
        <div className="fixed bottom-4 right-4 bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded shadow-lg z-[100] max-w-md animate-in slide-in-from-bottom-5">
          <p className="font-bold">通信エラー</p>
          <p className="text-sm">{error}</p>
          <button 
            onClick={() => fetchData()}
            className="mt-2 text-xs bg-red-200 hover:bg-red-300 px-3 py-1.5 rounded transition-colors"
          >
            再試行
          </button>
        </div>
      )}
    </>
  );
}

export default App;
