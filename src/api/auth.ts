import { apiClient } from './client';
import type { ApiResponse } from './client';

export interface User {
  userId: string;
  username: string;
  fullname: string;
  role: string | null;
  token: string;
  avatar?: string;
}

export const authApi = {
  login: async (username: string, password: string): Promise<User> => {
    const response = await apiClient.post<ApiResponse<User>>('/auth/login', {
      username,
      password,
    });

    if (response.data.success) {
      const user = response.data.data;
      return {
        ...user,
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`,
      };
    }
    throw new Error(response.data.message || 'Login failed');
  },
};
