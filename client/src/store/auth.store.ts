import { create } from 'zustand';
import { User } from '@testfarm/shared';
import { api } from '../services/api';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string) => Promise<void>;
  logout: () => void;
  checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,

  login: async (token: string) => {
    localStorage.setItem('tf_token', token);
    try {
      const res = await api.get<{ data: User }>('/auth/me');
      set({ user: res.data, isAuthenticated: true, isLoading: false });
    } catch {
      localStorage.removeItem('tf_token');
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },

  logout: () => {
    localStorage.removeItem('tf_token');
    set({ user: null, isAuthenticated: false });
  },

  checkAuth: async () => {
    const token = localStorage.getItem('tf_token');
    if (!token) {
      set({ isLoading: false });
      return;
    }
    try {
      const res = await api.get<{ data: User }>('/auth/me');
      set({ user: res.data, isAuthenticated: true, isLoading: false });
    } catch {
      localStorage.removeItem('tf_token');
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },
}));
