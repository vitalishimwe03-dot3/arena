// UI Store - Theme, sidebar state, toasts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type ThemeMode = 'dark' | 'light';
export type Density = 'comfortable' | 'compact';
export type Font = 'default' | 'serif' | 'mono' | 'rounded';

export interface UIState {
  theme: ThemeMode;
  density: Density;
  font: Font;
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  isMobile: boolean;
  
  // Actions
  setTheme: (theme: ThemeMode) => void;
  setDensity: (density: Density) => void;
  setFont: (font: Font) => void;
  toggleTheme: () => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobile: (isMobile: boolean) => void;
  
  // Toasts
  toasts: Array<{ id: string; type: 'success' | 'error' | 'info'; message: string; duration?: number }>;
  addToast: (toast: Omit<{ id: string; type: 'success' | 'error' | 'info'; message: string; duration?: number }, 'id'>) => void;
  removeToast: (id: string) => void;
  clearToasts: () => void;
}

const TOAST_TYPES = ['success', 'error', 'info'] as const;

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      density: 'comfortable',
      font: 'default',
      sidebarOpen: true,
      sidebarCollapsed: false,
      isMobile: false,
      
      setTheme: (theme) => {
        set({ theme });
        document.documentElement.dataset.theme = theme;
      },
      
      setDensity: (density) => {
        set({ density });
        document.documentElement.dataset.density = density;
      },
      
      setFont: (font) => {
        set({ font });
        document.documentElement.dataset.font = font;
      },
      
      toggleTheme: () => {
        const next = get().theme === 'dark' ? 'light' : 'dark';
        set({ theme: next });
        document.documentElement.dataset.theme = next;
      },
      
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setMobile: (isMobile) => set({ isMobile }),
      
      toasts: [],
      addToast: (toast) => {
        const id = crypto.randomUUID();
        set((state) => ({
          toasts: [...state.toasts, { ...toast, id }],
        }));
        if (toast.duration !== 0) {
          const duration = toast.duration ?? 5000;
          setTimeout(() => {
            get().removeToast(id);
          }, duration);
        }
      },
      removeToast: (id) => set((state) => ({
        toasts: state.toasts.filter(t => t.id !== id),
      })),
      clearToasts: () => set({ toasts: [] }),
    }),
    {
      name: 'peaceai-ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        theme: state.theme,
        density: state.density,
        font: state.font,
        sidebarOpen: state.sidebarOpen,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
    }
  )
);

// Initialize theme on first load
if (typeof document !== 'undefined') {
  const store = useUIStore.getState();
  document.documentElement.dataset.theme = store.theme;
  document.documentElement.dataset.density = store.density;
  document.documentElement.dataset.font = store.font;
}