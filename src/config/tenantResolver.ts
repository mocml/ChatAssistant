import type { TenantConfig } from './tenant.types';
import { defaultTenant } from '../tenants/default';
import { acbTenant } from '../tenants/acb';
import { tbpTenant } from '../tenants/tbp';

const tenants: Record<string, TenantConfig> = {
  default: defaultTenant,
  acb: acbTenant,
  tbp: tbpTenant,
};

export const resolveTenant = (tenantId?: string): TenantConfig => {
  return tenants[tenantId || 'default'] || defaultTenant;
};
