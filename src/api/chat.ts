import { apiClient } from './client';
import type { ApiResponse } from './client';

export interface Message {
  id: string;
  text: string;
  sender: 'user' | 'ai';
  timestamp: number;
}

export interface Conversation {
  id: string;
  name: string;
  inputs: any;
  introduction: string;
  status: string;
  created_at: number;
  updated_at: number;
  apiConversationId?: string;
  messages?: Message[];
  historyLoaded?: boolean;
}

export interface ConversationListResponse {
  data: Conversation[];
  has_more: boolean;
  limit: number;
}

export interface ApiMessageItem {
  id: string;
  conversation_id: string;
  query: string;
  answer: string;
  created_at: number; // UNIX epoch timestamp (seconds)
}

export interface ApiMessageListResponse {
  data: ApiMessageItem[];
  has_more: boolean;
  limit: number;
}

export const chatApi = {
  getChatHistory: async (userId: string, apiConversationId: string): Promise<Message[]> => {
    const response = await apiClient.get<ApiResponse<ApiMessageListResponse>>('/ai/messages', {
      params: {
        user: userId,
        conversation_id: apiConversationId,
      },
    });

    if (response.data.success && response.data.data) {
      const apiMessages = response.data.data.data || [];
      const messages: Message[] = [];

      apiMessages.forEach((item) => {
        // Explode into user and assistant messages
        if (item.query) {
          messages.push({
            id: `${item.id}-user`,
            text: item.query,
            sender: 'user',
            timestamp: item.created_at * 1000,
          });
        }
        if (item.answer) {
          messages.push({
            id: `${item.id}-ai`,
            text: item.answer,
            sender: 'ai',
            timestamp: item.created_at * 1000 + 100,
          });
        }
      });

      // Sort chronologically (oldest to newest)
      return messages.sort((a, b) => a.timestamp - b.timestamp);
    }
    return [];
  },

  getConversations: async (userId: string, limit = 20, lastId = ''): Promise<Conversation[]> => {
    const response = await apiClient.get<ApiResponse<ConversationListResponse>>('/ai/conversations', {
      params: {
        user: userId,
        limit,
        last_id: lastId,
      },
    });

    if (response.data.success) {
      return response.data.data.data;
    }
    return [];
  },


  getChatResponseStream: async (
    userId: string,
    query: string,
    conversationId: string | null,
    onChunk: (chunk: string) => void,
    onConversationId: (difyId: string) => void
  ): Promise<void> => {
    let token = '';
    const authStorage = localStorage.getItem('auth-storage');
    if (authStorage) {
      try {
        const { state } = JSON.parse(authStorage);
        token = state?.user?.token || '';
      } catch (e) {
        console.error('Error parsing auth-storage', e);
      }
    }

    const response = await fetch('https://mbf.xtransform.vn/api/ai/chat-messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'Accept': '*/*',
      },
      body: JSON.stringify({
        user: userId,
        response_mode: "streaming",
        conversation_id: conversationId || "",
        files: [],
        query: query,
        inputs: {
          type: "text",
          url: null,
          title: null
        },
        parent_message_id: null
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    if (!response.body) {
      throw new Error('Response body is null');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmedLine = line.trim();
        if (!trimmedLine) continue;

        if (trimmedLine.startsWith('data:')) {
          const dataContent = trimmedLine.slice(5).trim();
          try {
            const parsed = JSON.parse(dataContent);
            if (parsed.event === 'message' || parsed.answer) {
              if (parsed.answer) {
                onChunk(parsed.answer);
              }
              if (parsed.conversation_id) {
                onConversationId(parsed.conversation_id);
              }
            }
          } catch (e) {
            console.warn('Failed to parse SSE data', e, dataContent);
          }
        }
      }
    }
  }
};
