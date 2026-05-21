import React from 'react';
import { Sidebar } from '../chat/Sidebar';
import { ChatArea } from '../chat/ChatArea';
import { useTenant } from '../../context/TenantContext';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const MainLayout: React.FC = () => {
  const { config } = useTenant();
  const isSidebarRight = config.features.sidebarPosition === 'right';

  return (
    <div className={cn(
      "flex h-screen bg-background",
      isSidebarRight ? "flex-row-reverse" : "flex-row"
    )}>
      <Sidebar />
      <main className="flex-1 overflow-hidden">
        <ChatArea />
      </main>
    </div>
  );
};
