import React, { memo, useEffect } from 'react';
import {
  Button,
  Tooltip,
  Avatar,
  Body1,
  Caption1Strong,
  Spinner,
} from '@fluentui/react-components';

import { useChatStore } from '../../store/useChatStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useTenant } from '../../context/TenantContext';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { LogOut, MenuIcon, PanelLeft, SquarePen, Trash2 } from 'lucide-react';
import type { Conversation } from '../../api/chat';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const ConversationItem = memo(({
  conv,
  isActive,
  isCollapsed,
  onClick,
  onDelete
}: {
  conv: Conversation;
  isActive: boolean;
  isCollapsed: boolean;
  onClick: () => void;
  onDelete: (id: string) => void;
}) => {
  return (
    <Tooltip content={conv.name || 'Hội thoại'} relationship="label" positioning="after" showDelay={800}>
      <div
        onClick={onClick}
        className={cn(
          "group flex items-center gap-3 px-3 hover:bg-muted/40 rounded-lg cursor-pointer transition-all duration-200 min-h-[32px]",
          isActive
            ? "bg-muted text-primary"
            : "text-muted-foreground hover:text-primary",
          isCollapsed ? "justify-center px-0" : "px-3"
        )}
      >
        <div className={cn(
          "flex-1 flex items-center justify-between min-w-0 transition-all duration-300 ease-in-out overflow-hidden",
          isCollapsed ? "max-w-0 opacity-0 pointer-events-none" : "max-w-[1000px] opacity-100"
        )}>
          <div className="flex-1 min-w-0 mr-2">
            <div className={cn("font-normal block truncate text-sm whitespace-nowrap", isActive ? "font-semibold" : "")}>
              {conv.name || conv.inputs?.title || 'Hội thoại mới'}
            </div>
          </div>
          <div className="shrink-0 opacity-0 z-10 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
            <Button
              appearance="transparent"
              icon={<Trash2 size={14} />}
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(conv.id);
              }}
            />
          </div>
        </div>
      </div>
    </Tooltip>
  )
});

ConversationItem.displayName = 'ConversationItem';

export const Sidebar: React.FC = () => {
  const conversations = useChatStore((state) => state.conversations);
  const activeConversationId = useChatStore((state) => state.activeConversationId);
  const isCollapsed = useChatStore((state) => state.isSidebarCollapsed);
  const isLoading = useChatStore((state) => state.isLoading);
  const toggleSidebar = useChatStore((state) => state.toggleSidebar);
  const setActiveConversation = useChatStore((state) => state.setActiveConversation);
  const fetchConversations = useChatStore((state) => state.fetchConversations);
  const addConversation = useChatStore((state) => state.addConversation);
  const deleteConversation = useChatStore((state) => state.deleteConversation);

  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { config } = useTenant();
  const isSidebarRight = config.features.sidebarPosition === 'right';

  useEffect(() => {
    if (user?.userId) {
      fetchConversations(user.userId);
    }
  }, [user?.userId, fetchConversations]);

  const handleNewChat = () => {
    setActiveConversation(null);
  };

  const ToggleIcon = () => {
    if (isSidebarRight) {
      return isCollapsed ? MenuIcon : MenuIcon;
    }
    return isCollapsed ? PanelLeft : PanelLeft;
  };

  const IconComp = ToggleIcon();

  return (
    <div
      className={cn(
        "h-full flex flex-col bg-surface select-none border-x border-border transition-all duration-300 ease-in-out relative overflow-hidden shrink-0",
        isCollapsed ? "w-14" : "w-70"
      )}
    >
      {/* Header Area */}
      <div className="p-4 flex flex-col gap-8">
        {/* Toggle Button */}
        <div className={cn("flex w-full transition-all duration-300 justify-start")}>
          <div onClick={toggleSidebar} className='cursor-pointer p-1.5 hover:bg-muted rounded-md transition-colors'>
            <IconComp size={20} className="text-muted-foreground" />
          </div>
        </div>

        {/* New Chat Button */}
        <Tooltip content={isCollapsed ? "Cuộc hội thoại mới" : "Cuộc hội thoại mới"} relationship="label" positioning="after" showDelay={800}>
          <div
            className={cn(
              "flex justify-start items-center cursor-pointer rounded-md transition-all duration-300 shrink-0",
              activeConversationId === null
                ? "bg-muted text-primary font-semibold"
                : "text-primary-foreground hover:bg-muted hover:opacity-90",
              isCollapsed ? "justify-center" : "w-full"
            )}
            onClick={handleNewChat}
          >
            <div className="p-2 rounded-md">
              <SquarePen size={18} className="shrink-0 stroke-2" />
            </div>
            <span className={cn(
              "whitespace-nowrap font-semibold text-base transition-all duration-300 ease-in-out overflow-hidden",
              isCollapsed ? "max-w-0 opacity-0 ml-0" : "max-w-[150px] opacity-100 ml-1"
            )}>
              New Chat
            </span>
          </div>
        </Tooltip>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto thin-scrollbar  scrollbar-thumb-gray-300 px-4 flex flex-col gap-1">
        {!isCollapsed && <>
          {isLoading && conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2">
              <Spinner size="tiny" label={!isCollapsed ? "Đang tải..." : ""} />
            </div>
          ) : (
            <>
              {conversations.map((conv) => (
                <ConversationItem
                  key={conv.id}
                  conv={conv}
                  isActive={activeConversationId === conv.id}
                  isCollapsed={isCollapsed}
                  onClick={() => setActiveConversation(conv.id)}
                  onDelete={deleteConversation}
                />
              ))}
            </>
          )}
        </>}
      </div>

      {/* Footer / User Profile */}
      <div className={cn(
        "p-4 flex items-center gap-3 transition-all duration-300 min-h-[72px]",
        isCollapsed ? "justify-center" : "justify-between"
      )}>
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Avatar
            name={user?.fullname || user?.username}
            image={{ src: user?.avatar }}
            size={32}
            className="shrink-0"
          />
          <div className={cn(
            "flex flex-col min-w-0 transition-all duration-300 ease-in-out overflow-hidden",
            isCollapsed ? "max-w-0 opacity-0 ml-0" : "max-w-[200px] opacity-100 ml-1"
          )}>
            <Body1 block truncate className="font-semibold text-primary whitespace-nowrap">{user?.fullname || user?.username}</Body1>
            <Caption1Strong block truncate className="opacity-60 text-xs text-muted-foreground whitespace-nowrap">{config.name}</Caption1Strong>
          </div>
        </div>

        <div className={cn(
          "transition-all duration-300 shrink-0",
          isCollapsed ? "max-w-0 opacity-0 pointer-events-none" : "max-w-[40px] opacity-100"
        )}>
          <Button
            appearance="subtle"
            icon={<LogOut size={18} />}
            onClick={logout}
            className="text-muted-foreground hover:text-primary min-w-0"
          />
        </div>
      </div>
    </div>
  );
};
