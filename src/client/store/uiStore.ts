// UI Store — theme, density, font, sidebar state and toasts.
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type ThemeMode = 'dark' | 'light';
export type Density = 'comfortable' | 'compact';
export type Font = 'default' | 'serif' | 'mono' | 'rounded';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
  duration?: number;
}

export interface UIState {
  theme: ThemeMode;
  density: Density;
  font: Font;
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  isMobile: boolean;
  toasts: ToastItem[];
  setTheme: (theme: ThemeMode) => void;
  setDensity: (density: Density) => void;
  setFont: (font: Font) => void;
  toggleTheme: () => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;
  setMobile: (isMobile: boolean) => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  removeToast: (id: string) => void;
  clearToasts: () => void;
}

function applyAttrs(theme: ThemeMode, density: Density, font: Font) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.density = density;
  document.documentElement.dataset.font = font;
}

function initialTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem('peaceai-ui');
    const parsed = raw ? JSON.parse(raw) : null;
    const saved = parsed?.state?.theme;
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* ignore */ }
  return 'dark';
}

function initialMobile(): boolean {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(max-width: 1023px)').matches;
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      theme: initialTheme(),
      density: 'comfortable',
      font: 'default',
      sidebarOpen: true,
      sidebarCollapsed: false,
      isMobile: initialMobile(),
      toasts: [],
      setTheme: (theme) => {
        set({ theme });
        applyAttrs(theme, get().density, get().font);
      },
      setDensity: (density) => {
        set({ density });
        applyAttrs(get().theme, density, get().font);
      },
      setFont: (font) => {
        set({ font });
        applyAttrs(get().theme, get().density, font);
      },
      toggleTheme: () => {
        const next = get().theme === 'dark' ? 'light' : 'dark';
        set({ theme: next });
        applyAttrs(next, get().density, get().font);
      },
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      toggleSidebarCollapsed: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setMobile: (isMobile) => set({ isMobile }),
      addToast: (toast) => {
        const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        set((state) => ({ toasts: [...state.toasts.slice(-4), { ...toast, id }] }));
        if (toast.duration !== 0) {
          setTimeout(() => get().removeToast(id), toast.duration ?? 5000);
        }
      },
      removeToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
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
    },
  ),
);

if (typeof document !== 'undefined') {
  const s = useUIStore.getState();
  applyAttrs(s.theme, s.density, s.font);
}
