import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Conversation, Message } from '../api/chat';
import { chatApi } from '../api/chat';
import { useAuthStore } from './useAuthStore';

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  isSidebarCollapsed: boolean;
  isLoading: boolean;

  setActiveConversation: (id: string | null) => void;
  fetchConversations: (userId: string) => Promise<void>;
  fetchHistory: (userId: string, conversationId: string, apiConversationId: string) => Promise<void>;
  promoteTempConversation: (tempId: string, realId: string, userId: string) => Promise<void>;
  addConversation: (title: string) => string;
  addMessage: (conversationId: string, message: Omit<Message, 'id' | 'timestamp'>) => void;
  updateLastAIMessage: (conversationId: string, text: string) => void;
  setApiConversationId: (conversationId: string, apiId: string) => void;
  addNodeStarted: (conversationId: string, nodeData: { node_id: string; node_type: string; title: string }) => void;
  addNodeFinished: (conversationId: string, nodeData: { node_id: string; node_type: string; title: string; status: string; elapsed_time: number }) => void;
  deleteConversation: (id: string) => Promise<void>;
  renameConversation: (id: string, newName: string) => Promise<void>;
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

      fetchHistory: async (userId, conversationId, apiConversationId) => {
        try {
          const historyMessages = await chatApi.getChatHistory(userId, apiConversationId);
          set((state) => ({
            conversations: state.conversations.map((conv) =>
              conv.id === conversationId
                ? {
                  ...conv,
                  messages: historyMessages,
                  historyLoaded: true,
                }
                : conv
            ),
          }));
        } catch (error) {
          console.error('Failed to fetch chat history', error);
          throw error;
        }
      },

      promoteTempConversation: async (tempId, realId, userId) => {
        try {
          const serverConversations = await chatApi.getConversations(userId);

          // Get the current messages of the temp conversation in state
          const state = get();
          const tempConv = state.conversations.find((c) => c.id === tempId);
          const messages = tempConv?.messages || [];

          // Find the conversation with realId in the fetched list
          const serverConv = serverConversations.find((c) => c.id === realId);

          if (serverConv) {
            // Found on server, merge messages and remove temporary one
            const updatedConversations = serverConversations.map((conv) =>
              conv.id === realId
                ? {
                  ...conv,
                  messages: messages,
                  historyLoaded: true,
                }
                : conv
            );
            set({
              conversations: updatedConversations,
              activeConversationId: realId,
            });
          } else {
            // Fallback: server hasn't indexed it yet, convert the temp conversation
            set((state) => ({
              conversations: state.conversations.map((conv) =>
                conv.id === tempId
                  ? {
                    ...conv,
                    id: realId,
                    apiConversationId: realId,
                  }
                  : conv
              ),
              activeConversationId: realId,
            }));
          }
        } catch (error) {
          console.error('Failed to promote temporary conversation', error);
          // Fallback on error: convert the temp conversation
          set((state) => ({
            conversations: state.conversations.map((conv) =>
              conv.id === tempId
                ? {
                  ...conv,
                  id: realId,
                  apiConversationId: realId,
                }
                : conv
            ),
            activeConversationId: realId,
          }));
        }
      },

      addConversation: (title) => {
        const id = `temp-${Date.now()}`;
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
          historyLoaded: true,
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
          id: `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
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

      addNodeStarted: (conversationId, nodeData) => {
        set((state) => ({
          conversations: state.conversations.map((conv) => {
            if (conv.id !== conversationId) return conv;
            const messages = conv.messages || [];
            if (messages.length === 0) return conv;

            const newMessages = [...messages];
            const lastMsgIndex = newMessages.length - 1;
            const lastMsg = newMessages[lastMsgIndex];

            if (lastMsg.sender === 'ai') {
              const thoughts = lastMsg.thoughts || [];
              if (!thoughts.some(t => t.node_id === nodeData.node_id)) {
                newMessages[lastMsgIndex] = {
                  ...lastMsg,
                  thoughts: [
                    ...thoughts,
                    {
                      node_id: nodeData.node_id,
                      node_type: nodeData.node_type,
                      title: nodeData.title,
                      status: 'running',
                    }
                  ]
                };
              }
            }
            return {
              ...conv,
              messages: newMessages,
            };
          }),
        }));
      },

      addNodeFinished: (conversationId, nodeData) => {
        set((state) => ({
          conversations: state.conversations.map((conv) => {
            if (conv.id !== conversationId) return conv;
            const messages = conv.messages || [];
            if (messages.length === 0) return conv;

            const newMessages = [...messages];
            const lastMsgIndex = newMessages.length - 1;
            const lastMsg = newMessages[lastMsgIndex];

            if (lastMsg.sender === 'ai') {
              const thoughts = lastMsg.thoughts || [];
              const updatedThoughts = thoughts.map(t =>
                t.node_id === nodeData.node_id
                  ? {
                    ...t,
                    status: nodeData.status === 'failed' ? 'failed' as const : 'succeeded' as const,
                    elapsed_time: nodeData.elapsed_time,
                  }
                  : t
              );

              if (!thoughts.some(t => t.node_id === nodeData.node_id)) {
                updatedThoughts.push({
                  node_id: nodeData.node_id,
                  node_type: nodeData.node_type,
                  title: nodeData.title,
                  status: nodeData.status === 'failed' ? 'failed' as const : 'succeeded' as const,
                  elapsed_time: nodeData.elapsed_time,
                });
              }

              newMessages[lastMsgIndex] = {
                ...lastMsg,
                thoughts: updatedThoughts
              };
            }
            return {
              ...conv,
              messages: newMessages,
            };
          }),
        }));
      },

      deleteConversation: async (id) => {
        set((state) => ({
          conversations: state.conversations.filter((c) => c.id !== id),
          activeConversationId: get().activeConversationId === id ? null : get().activeConversationId,
        }));

        const userId = useAuthStore.getState().user?.userId;
        if (userId && id.includes('-') && id.length > 20) {
          try {
            await chatApi.deleteConversation(userId, id);
            // Refetch to pull up the next item in line and keep exactly 20 items in view
            await get().fetchConversations(userId);
          } catch (error) {
            console.error('Failed to delete conversation on server', error);
          }
        }
      },

      renameConversation: async (id, newName) => {
        // Optimistically rename locally
        set((state) => ({
          conversations: state.conversations.map((c) =>
            c.id === id ? { ...c, name: newName } : c
          ),
        }));

        const userId = useAuthStore.getState().user?.userId;
        if (userId && id.includes('-') && id.length > 20) {
          try {
            await chatApi.renameConversation(userId, id, newName, false);
          } catch (error) {
            console.error('Failed to rename conversation on server', error);
          }
        }
      },
    }),
    {
      name: 'chat-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
