import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Conversation, Message } from '../api/chat';
import { chatApi } from '../api/chat';

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  isSidebarCollapsed: boolean;
  isLoading: boolean;
  
  setActiveConversation: (id: string | null) => void;
  fetchConversations: (userId: string) => Promise<void>;
  addConversation: (title: string) => string;
  addMessage: (conversationId: string, message: Omit<Message, 'id' | 'timestamp'>) => void;
  updateLastAIMessage: (conversationId: string, text: string) => void;
  setApiConversationId: (conversationId: string, apiId: string) => void;
  deleteConversation: (id: string) => void;
  toggleSidebar: () => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      conversations: [],
      activeConversationId: null,
      isSidebarCollapsed: false,
      isLoading: false,

      setActiveConversation: (id) => set({ activeConversationId: id }),

      toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),

      fetchConversations: async (userId) => {
        set({ isLoading: true });
        try {
          const data = await chatApi.getConversations(userId);
          set({ conversations: data });
        } catch (error) {
          console.error('Failed to fetch conversations', error);
        } finally {
          set({ isLoading: false });
        }
      },

      addConversation: (title) => {
        const id = Date.now().toString();
        const now = Math.floor(Date.now() / 1000);
        const newConversation: Conversation = {
          id,
          name: title,
          inputs: {},
          introduction: '',
          status: 'normal',
          created_at: now,
          updated_at: now,
          messages: [],
        };
        set((state) => ({
          conversations: [newConversation, ...state.conversations],
          activeConversationId: id,
        }));
        return id;
      },

      addMessage: (conversationId, messageData) => {
        const newMessage: Message = {
          ...messageData,
          id: Date.now().toString(),
          timestamp: Date.now(),
        };

        const now = Math.floor(Date.now() / 1000);

        set((state) => ({
          conversations: state.conversations.map((conv) =>
            conv.id === conversationId
              ? {
                  ...conv,
                  messages: [...(conv.messages || []), newMessage],
                  updated_at: now,
                }
              : conv
          ).sort((a, b) => b.updated_at - a.updated_at),
        }));
      },

      updateLastAIMessage: (conversationId, text) => {
        set((state) => ({
          conversations: state.conversations.map((conv) => {
            if (conv.id !== conversationId) return conv;
            const messages = conv.messages || [];
            if (messages.length === 0) return conv;

            const newMessages = [...messages];
            for (let i = newMessages.length - 1; i >= 0; i--) {
              if (newMessages[i].sender === 'ai') {
                newMessages[i] = {
                  ...newMessages[i],
                  text,
                };
                break;
              }
            }

            return {
              ...conv,
              messages: newMessages,
              updated_at: Math.floor(Date.now() / 1000),
            };
          }),
        }));
      },

      setApiConversationId: (conversationId, apiId) => {
        set((state) => ({
          conversations: state.conversations.map((conv) =>
            conv.id === conversationId
              ? {
                  ...conv,
                  apiConversationId: apiId,
                }
              : conv
          ),
        }));
      },

      deleteConversation: (id) => {
        set((state) => ({
          conversations: state.conversations.filter((c) => c.id !== id),
          activeConversationId: get().activeConversationId === id ? null : get().activeConversationId,
        }));
      },
    }),
    {
      name: 'chat-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
