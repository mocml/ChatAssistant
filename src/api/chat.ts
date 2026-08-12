import { apiClient, API_BASE_URL } from './client';
import type { ApiResponse } from './client';

export interface AgentThought {
  node_id: string;
  node_type: string;
  title: string;
  status: 'running' | 'succeeded' | 'failed';
  elapsed_time?: number;
}

export interface Message {
  id: string;
  text: string;
  sender: 'user' | 'ai';
  timestamp: number;
  thoughts?: AgentThought[];
  files?: Array<{ id: string; name: string; type: string; url?: string }>;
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
  message_files?: Array<{
    id: string;
    filename: string;
    type: string;
    url: string;
    belongs_to?: string;
    upload_file_id?: string;
    mime_type?: string;
    size?: number;
  }>;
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
        const apiFiles = item.message_files || [];
        
        const mappedFiles = apiFiles.map((file) => {
          let fullUrl = file.url || '';
          if (fullUrl && fullUrl.startsWith('/')) {
            fullUrl = `https://mbf.xtransform.vn/api${fullUrl}`;
          }
          return {
            id: file.id || file.upload_file_id || Math.random().toString(),
            name: file.filename || 'Tệp đính kèm',
            type: file.type || 'document',
            url: fullUrl,
          };
        });

        const userFiles = mappedFiles.filter((_, idx) => !apiFiles[idx].belongs_to || apiFiles[idx].belongs_to === 'user');
        const aiFiles = mappedFiles.filter((_, idx) => apiFiles[idx].belongs_to === 'assistant' || apiFiles[idx].belongs_to === 'ai');

        // Explode into user and assistant messages
        if (item.query) {
          messages.push({
            id: `${item.id}-user`,
            text: item.query,
            sender: 'user',
            timestamp: item.created_at * 1000,
            files: userFiles.length > 0 ? userFiles : undefined,
          });
        }
        if (item.answer) {
          messages.push({
            id: `${item.id}-ai`,
            text: item.answer,
            sender: 'ai',
            timestamp: item.created_at * 1000 + 100,
            files: aiFiles.length > 0 ? aiFiles : undefined,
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
    files: Array<{ type: string; transfer_method: string; upload_file_id: string }> = [],
    onChunk: (chunk: string) => void,
    onConversationId: (difyId: string) => void,
    onNodeStarted?: (data: { node_id: string; node_type: string; title: string }) => void,
    onNodeFinished?: (data: { node_id: string; node_type: string; title: string; status: string; elapsed_time: number }) => void,
    onTaskId?: (taskId: string) => void,
    onMessageId?: (messageId: string) => void,
    signal?: AbortSignal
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

    const response = await fetch(`${API_BASE_URL}/ai/chat-messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'Accept': '*/*',
      },
      signal,
      body: JSON.stringify({
        user: userId,
        response_mode: "streaming",
        conversation_id: conversationId || "",
        files: files,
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
            if (parsed.task_id) {
              onTaskId?.(parsed.task_id);
            }
            if (parsed.message_id) {
              onMessageId?.(parsed.message_id);
            }
            if (parsed.event === 'node_started') {
              onNodeStarted?.(parsed.data);
            } else if (parsed.event === 'node_finished') {
              onNodeFinished?.(parsed.data);
            } else if (parsed.event === 'message' || parsed.answer) {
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
  },

  deleteConversation: async (userId: string, apiConversationId: string): Promise<boolean> => {
    const response = await apiClient.delete<ApiResponse<any>>(`/ai/conversations/${apiConversationId}`, {
      data: {
        user: userId,
      },
    });
    return response.data.success;
  },

  renameConversation: async (userId: string, apiConversationId: string, name: string, autoGenerate = false): Promise<boolean> => {
    const response = await apiClient.post<ApiResponse<any>>(`/ai/conversations/${apiConversationId}/name`, {
      name,
      auto_generate: autoGenerate,
      user: userId,
    });
    return response.data.success;
  },

  uploadFile: async (userId: string, file: File): Promise<{ id: string; name: string; extension: string; mime_type: string; size: number }> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('user', userId);

    const response = await apiClient.post<ApiResponse<{ id: string; name: string; extension: string; mime_type: string; size: number }>>('/ai/files/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || 'Failed to upload file');
  },

  stopChatResponse: async (taskId: string, userId: string): Promise<boolean> => {
    const response = await apiClient.post<ApiResponse<any>>(`/ai/chat-messages/${taskId}/stop`, {
      user: userId,
    });
    return response.data.success;
  },

  getSuggestedQuestions: async (messageId: string, userId: string): Promise<string[]> => {
    const response = await apiClient.get<ApiResponse<{ result: string; data: string[] }>>(`/ai/messages/${messageId}/suggested`, {
      params: {
        user: userId,
      },
    });
    if (response.data.success && response.data.data) {
      return response.data.data.data || [];
    }
    return [];
  }
};

