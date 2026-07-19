import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../services/firebase';
import { Loader2, PackageSearch, AlertCircle } from 'lucide-react';

interface LoginProps {
  onLoginSuccess: (email: string) => void;
}

export function Login({ onLoginSuccess }: LoginProps) {
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const email = result.user.email;
      if (email) {
        onLoginSuccess(email);
      } else {
        setError('Googleアカウントからメールアドレスを取得できませんでした。');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'ログインに失敗しました。');
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 space-y-8 text-center">
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="w-16 h-16 bg-brand-primary/10 rounded-2xl flex items-center justify-center">
            <PackageSearch className="w-8 h-8 text-brand-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">在庫管理システム</h1>
            <p className="text-slate-500 mt-2 text-sm">
              指定されたGoogleアカウントでのみアクセス可能です
            </p>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-4 rounded-lg flex items-start gap-3 text-left">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        <button
          onClick={handleGoogleLogin}
          disabled={isLoggingIn}
          className="w-full flex items-center justify-center gap-3 bg-white border border-slate-300 text-slate-700 px-4 py-3 rounded-lg hover:bg-slate-50 transition-colors font-medium disabled:opacity-50"
        >
          {isLoggingIn ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
          )}
          Googleでログイン
        </button>
      </div>
    </div>
  );
}
