// Auth Store — session and user state (cookie-based; server is source of truth).
import { create } from 'zustand';
import type { User, Tenant } from '../types/api';

export interface GuestSessionState {
  remaining: number | null;
}

interface AuthState {
  user: User | null;
  tenant: Tenant | null;
  isGuest: boolean;
  guestRemaining: number | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setSession: (user: User, tenant: Tenant) => void;
  setGuestSession: (tenant: Tenant, remaining: number | null) => void;
  setGuestRemaining: (remaining: number | null) => void;
  clearSession: () => void;
  setLoading: (loading: boolean) => void;
  setUser: (user: User) => void;
  setTenant: (tenant: Tenant) => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  tenant: null,
  isGuest: false,
  guestRemaining: null,
  isAuthenticated: false,
  isLoading: true,
  setSession: (user, tenant) =>
    set({ user, tenant, isGuest: false, guestRemaining: null, isAuthenticated: true, isLoading: false }),
  setGuestSession: (tenant, remaining) =>
    set({ user: null, tenant, isGuest: true, guestRemaining: remaining, isAuthenticated: false, isLoading: false }),
  setGuestRemaining: (remaining) => set({ guestRemaining: remaining }),
  clearSession: () =>
    set({ user: null, tenant: null, isGuest: false, guestRemaining: null, isAuthenticated: false, isLoading: false }),
  setLoading: (loading) => set({ isLoading: loading }),
  setUser: (user) => set({ user }),
  setTenant: (tenant) => set({ tenant }),
}));