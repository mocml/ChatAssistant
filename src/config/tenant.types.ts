import React from 'react';

export type SidebarPosition = 'left' | 'right';

export interface TenantConfig {
  id: string;
  name: string;
  logoUrl?: string;
  themeClass: string;
  features: {
    sidebarPosition: SidebarPosition;
  };
  components?: {
    CustomLogin?: React.ComponentType;
  };
}
