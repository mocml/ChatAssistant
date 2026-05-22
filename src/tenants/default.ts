import type { TenantConfig } from '../config/tenant.types';

export const defaultTenant: TenantConfig = {
  id: 'default',
  name: 'Tellmewhy',
  themeClass: 'theme-default',
  features: {
    sidebarPosition: 'left',
  },
};
