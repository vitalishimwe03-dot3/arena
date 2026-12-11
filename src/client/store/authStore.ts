// Auth Store - Session and user state
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { User, Tenant } from '../types/api';

interface AuthState {
  user: User | null;
  tenant: Tenant | null;
  isGuest: boolean;
  guestSession: { token: string; remaining: number } | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  // Actions
  setSession: (user: User, tenant: Tenant) => void;
  setGuestSession: (token: string, remaining: number, tenant: Tenant) => void;
  clearSession: () => void;
  setLoading: (loading: boolean) => void;
  updateUserTheme: (theme: { mode: 'dark' | 'light'; accent?: string }) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      tenant: null,
      isGuest: false,
      guestSession: null,
      isAuthenticated: false,
      isLoading: true,
      
      setSession: (user, tenant) => {
        set({
          user,
          tenant,
          isGuest: false,
          guestSession: null,
          isAuthenticated: true,
          isLoading: false,
        });
      },
      
      setGuestSession: (token, remaining, tenant) => {
        set({
          user: null,
          tenant,
          isGuest: true,
          guestSession: { token, remaining },
          isAuthenticated: false,
          isLoading: false,
        });
      },
      
      clearSession: () => {
        set({
          user: null,
          tenant: null,
          isGuest: false,
          guestSession: null,
          isAuthenticated: false,
          isLoading: false,
        });
      },
      
      setLoading: (loading) => set({ isLoading: loading }),
      
      updateUserTheme: (theme) => {
        set((state) => {
          if (state.user) {
            state.user.theme = theme;
          }
        });
      },
    }),
    {
      name: 'peaceai-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: () => ({}),
    }
  )
);

// Helper to get initial auth state
export const initialAuthState: Partial<AuthState> = {
  user: null,
  tenant: null,
  isGuest: false,
  guestSession: null,
  isAuthenticated: false,
  isLoading: true,
};