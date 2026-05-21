import React, { useState } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import { authApi } from '../../api/auth';
import { LogIn, User, Mail } from 'lucide-react';
import { useTenant } from '../../context/TenantContext';

export const Login: React.FC = () => {
  const [username, setUsername] = useState('mbf');
  const [password, setPassword] = useState('mbF@2026');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const login = useAuthStore((state) => state.login);
  const { config } = useTenant();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      const user = await authApi.login(username, password);
      login(user);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Tài khoản hoặc mật khẩu không đúng.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-8 bg-surface p-8 rounded-2xl shadow-sm border border-border">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 bg-primary rounded-xl flex items-center justify-center mb-4">
            <LogIn className="text-primary-foreground h-6 w-6" />
          </div>
          <h2 className="text-2xl font-semibold text-primary tracking-tight">Chào mừng tới {config.name}</h2>
          <p className="mt-2 text-sm text-muted-foreground">Đăng nhập vào tài khoản của bạn</p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-primary mb-1">Tên đăng nhập</label>
              <input
                type="text"
                required
                className="w-full px-4 py-2.5 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
                placeholder="Nhập tên đăng nhập"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-primary mb-1">Mật khẩu</label>
              <input
                type="password"
                required
                className="w-full px-4 py-2.5 bg-background border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {error && <p className="text-red-500 text-sm text-center font-medium">{error}</p>}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-primary-foreground bg-primary hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-colors disabled:opacity-50"
          >
            {isLoading ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-surface text-muted-foreground">Hoặc tiếp tục với</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              className="flex items-center justify-center py-2.5 px-4 border border-border rounded-lg bg-surface text-sm font-medium text-primary hover:bg-muted transition-colors"
            >
              <User className="h-5 w-5 mr-2" />
              Github
            </button>
            <button
              type="button"
              className="flex items-center justify-center py-2.5 px-4 border border-border rounded-lg bg-surface text-sm font-medium text-primary hover:bg-muted transition-colors"
            >
              <Mail className="h-5 w-5 mr-2" />
              Google
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
