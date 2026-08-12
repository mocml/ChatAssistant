import React, { memo, useEffect, useState } from 'react';
import {
  Button,
  Tooltip,
  Avatar,
  Body1,
  Caption1Strong,
  Spinner,
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  Input,
} from '@fluentui/react-components';

import { useChatStore } from '../../store/useChatStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useTenant } from '../../context/TenantContext';
import { cn } from '../../utils/cn';
import { LogOut, MenuIcon, PanelLeft, SquarePen, Trash2, MoreVertical, PenLine } from 'lucide-react';
import type { Conversation } from '../../api/chat';

const ConversationItem = memo(({
  conv,
  isActive,
  isCollapsed,
  onClick,
  onDelete,
  onRename
}: {
  conv: Conversation;
  isActive: boolean;
  isCollapsed: boolean;
  onClick: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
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
            <Menu>
              <MenuTrigger disableButtonEnhancement>
                <Button
                  appearance="transparent"
                  icon={<MoreVertical size={16} strokeWidth={2} />}
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                />
              </MenuTrigger>
              <MenuPopover>
                <MenuList className="!min-w-30!">
                  <MenuItem
                    icon={<PenLine size={14} />}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRename(conv.id, conv.name || conv.inputs?.title || 'Hội thoại mới');
                    }}
                  >
                    Đổi tên
                  </MenuItem>
                  <MenuItem
                    icon={<Trash2 size={14} />}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(conv.id);
                    }}
                  >
                    <span className="">Xóa</span>
                  </MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>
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
  const renameConversation = useChatStore((state) => state.renameConversation);

  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { config } = useTenant();
  const isSidebarRight = config.features.sidebarPosition === 'right';

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedDeleteId, setSelectedDeleteId] = useState<string | null>(null);

  const [isRenameDialogOpen, setIsRenameDialogOpen] = useState(false);
  const [selectedRenameId, setSelectedRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const handleDeleteClick = (id: string) => {
    setSelectedDeleteId(id);
    setIsDeleteDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    if (selectedDeleteId) {
      deleteConversation(selectedDeleteId);
      setSelectedDeleteId(null);
    }
    setIsDeleteDialogOpen(false);
  };

  const handleRenameClick = (id: string, currentName: string) => {
    setSelectedRenameId(id);
    setRenameValue(currentName);
    setIsRenameDialogOpen(true);
  };

  const handleConfirmRename = () => {
    if (selectedRenameId && renameValue.trim()) {
      renameConversation(selectedRenameId, renameValue.trim());
      setSelectedRenameId(null);
      setRenameValue('');
    }
    setIsRenameDialogOpen(false);
  };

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
        isCollapsed ? "w-18" : "w-80"
      )}
    >
      {/* Header Area */}
      <div className="p-4 flex flex-col gap-8">
        {/* Toggle Button */}
        <div className={cn("flex w-full transition-all duration-300 justify-start")}>
          <div onClick={toggleSidebar} className='cursor-pointer p-1.5 items-center flex jus hover:bg-muted rounded-md transition-colors'>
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
              "whitespace-nowrap font-semibold text-base transition-all duration-300 ease-in-out overflow-hidden w-full",
              isCollapsed ? "" : " opacity-100"
            )}>
              New Chat
            </span>
          </div>
        </Tooltip>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto thin-scrollbar  scrollbar-thumb-gray-300 px-1 flex flex-col gap-1">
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
                  onDelete={handleDeleteClick}
                  onRename={handleRenameClick}
                />
              ))}
            </>
          )}
        </>}
      </div>

      {/* Footer / User Profile */}
      <div className={cn(
        "p-4 flex items-center gap-3 transition-all duration-300 min-h-18",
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
            isCollapsed ? "max-w-0 opacity-0 ml-0" : "max-w-50 opacity-100 ml-1"
          )}>
            <Body1 block truncate className="font-semibold text-primary whitespace-nowrap">{user?.fullname || user?.username}</Body1>
            <Caption1Strong block truncate className="opacity-60 text-xs text-muted-foreground whitespace-nowrap">
              {/* {config.name} */}
              Starter
            </Caption1Strong>
          </div>
        </div>

        <div className={cn(
          "transition-all duration-300 shrink-0",
          isCollapsed ? "max-w-0 opacity-0 pointer-events-none" : "max-w-10 opacity-100"
        )}>
          <Button
            appearance="subtle"
            icon={<LogOut size={18} />}
            onClick={logout}
            className="text-muted-foreground hover:text-primary min-w-0"
          />
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={(_, data) => setIsDeleteDialogOpen(data.open)}>
        <DialogSurface className="rounded-4xl! max-w-xs">
          <DialogBody>
            <DialogTitle className="text-lg font-semibold text-primary">Bạn muốn xoá cuộc trò chuyện?</DialogTitle>
            <DialogContent className="text-muted-foreground text-sm py-4">
              Thao tác này sẽ xoá các câu lệnh, câu trả lời và ý kiến phản hồi khỏi Hoạt động của bạn trên Các ứng dụng Tellmewhy, cũng như mọi nội dung bạn đã tạo.
            </DialogContent>
            <DialogActions className="flex justify-end gap-2">
              <Button appearance="secondary" onClick={() => setIsDeleteDialogOpen(false)} className="rounded-xl! border-none! bg-layout!">
                Hủy
              </Button>
              <Button
                appearance="primary"
                onClick={handleConfirmDelete}
                className="bg-primary! hover:bg-primary/80! text-white border-none transition-colors duration-200 rounded-xl!"
              >
                Xóa
              </Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>

      {/* Rename Dialog */}
      <Dialog open={isRenameDialogOpen} onOpenChange={(_, data) => setIsRenameDialogOpen(data.open)}>
        <DialogSurface className="rounded-4xl! max-w-xs">
          <DialogBody>
            <DialogTitle className="text-lg font-semibold text-primary">Đổi tên cuộc trò chuyện</DialogTitle>
            <DialogContent className="text-muted-foreground text-sm py-4 flex flex-col gap-2">
              <label htmlFor="rename-input" className="text-xs text-muted-foreground font-medium mb-1">Tên cuộc trò chuyện mới</label>
              <input
                id="rename-input"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                placeholder="Nhập tên mới..."
                className="w-full px-3.5 py-2 bg-muted/20 border border-border text-primary rounded-xl! focus:outline-none!  text-sm font-normal transition-all"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleConfirmRename();
                  }
                }}
              />
            </DialogContent>
            <DialogActions className="flex justify-end gap-2">
              <Button appearance="secondary" onClick={() => setIsRenameDialogOpen(false)} className="rounded-xl! border-none! bg-layout!">
                Hủy
              </Button>
              <Button
                appearance="primary"
                onClick={handleConfirmRename}
                className="bg-primary! hover:bg-primary/80! text-white border-none transition-colors duration-200 rounded-xl!"
              >
                Lưu
              </Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </div>
  );
};
