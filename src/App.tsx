import React from 'react';
import { FluentProvider, webLightTheme } from '@fluentui/react-components';
import { LucideProvider } from 'lucide-react';
import { useAuthStore } from './store/useAuthStore';
import { Login } from './components/auth/Login';
import { MainLayout } from './components/layout/MainLayout';
import { TenantProvider } from './context/TenantContext';
import { Toast } from './components/ui/Toast';

const AppContent: React.FC = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  return (
    <div className="w-full h-screen overflow-hidden">
      {isAuthenticated ? <MainLayout /> : <Login />}
    </div>
  );
};

const App: React.FC = () => {
  return (
    <TenantProvider>
      <FluentProvider theme={webLightTheme}>
        <LucideProvider size={20} strokeWidth={1.5}>
          <AppContent />
          <Toast />
        </LucideProvider>
      </FluentProvider>
    </TenantProvider>
  );
};

export default App;
