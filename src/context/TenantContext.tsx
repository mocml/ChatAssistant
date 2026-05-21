import React, { createContext, useContext, useEffect, useMemo } from 'react';
import type { TenantConfig } from '../config/tenant.types';
import { resolveTenant } from '../config/tenantResolver';

interface TenantContextType {
  config: TenantConfig;
}

const TenantContext = createContext<TenantContextType | undefined>(undefined);

export const TenantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const tenantId = import.meta.env.VITE_TENANT;
  
  const config = useMemo(() => resolveTenant(tenantId), [tenantId]);

  useEffect(() => {
    // Apply theme class to document element
    const root = document.documentElement;
    
    // Remove existing theme classes
    root.classList.forEach(cls => {
      if (cls.startsWith('theme-')) root.classList.remove(cls);
    });
    
    root.classList.add(config.themeClass);
    
    // Update document title if needed
    document.title = config.name;
  }, [config]);

  return (
    <TenantContext.Provider value={{ config }}>
      {children}
    </TenantContext.Provider>
  );
};

export const useTenant = () => {
  const context = useContext(TenantContext);
  if (!context) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return context;
};
