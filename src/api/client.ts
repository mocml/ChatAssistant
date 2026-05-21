import axios from 'axios';

const API_BASE_URL = 'https://mbf.xtransform.vn/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
});

// Interceptor to add Bearer token to every request
apiClient.interceptors.request.use((config) => {
  const authStorage = localStorage.getItem('auth-storage');
  if (authStorage) {
    try {
      const { state } = JSON.parse(authStorage);
      const token = state?.user?.token;
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      console.error('Error parsing auth-storage', e);
    }
  }
  return config;
});

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: number;
}
