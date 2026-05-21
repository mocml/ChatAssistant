import type { TenantConfig } from '../config/tenant.types';

export const defaultTenant: TenantConfig = {
  id: 'default',
  name: 'ChatAssistant',
  themeClass: 'theme-default',
  features: {
    sidebarPosition: 'left',
  },
};
