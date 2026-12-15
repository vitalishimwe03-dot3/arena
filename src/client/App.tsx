// App — routing + session bootstrap.
// Auth is cookie-based: /api/auth/me decides; guests get a guest session so
// the chat works without an account (history is guest-scoped server-side).
import * as React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { useUIStore } from './store/uiStore';
import { useChatStore } from './store/chatStore';
import { ChatPage, triggerNewChat } from './pages/ChatPage';
import { SettingsPage } from './pages/SettingsPage';
import { AdminPage } from './pages/AdminPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/PasswordResetPages';
import { SharePage } from './pages/SharePage';
import { Shell } from './components/layout/Shell';
import { BrandLogo } from './components/layout/BrandLogo';
import { Toasts } from './components/ui/Toasts';
import { authApi, guestApi } from './lib/api';

function BootScreen() {
  return (
    <div className="flex h-[100dvh] items-center justify-center bg-bg">
      <div className="flex flex-col items-center gap-3 fade-up">
        <BrandLogo size="lg" />
        <div className="text-base font-bold">PeaceAi</div>
        <p className="text-sm text-muted">Opening your workspace…</p>
      </div>
    </div>
  );
}

function AppContent() {
  const location = useLocation();
  const isLoading = useAuthStore((s) => s.isLoading);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isGuest = useAuthStore((s) => s.isGuest);
  const setSession = useAuthStore((s) => s.setSession);
  const setGuestSession = useAuthStore((s) => s.setGuestSession);
  const setTheme = useUIStore((s) => s.setTheme);
  const themeSyncedFor = React.useRef<string | null>(null);

  // Bootstrap session once.
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { user, tenant } = await authApi.me();
        if (cancelled) return;
        setSession(user, tenant);
        if (user.theme?.mode && themeSyncedFor.current !== user.id) {
          themeSyncedFor.current = user.id;
          setTheme(user.theme.mode);
        }
        return;
      } catch { /* not signed in — try guest */ }
      try {
        const res = (await guestApi.session()) as {
          tenant: Parameters<typeof setGuestSession>[0];
          guest?: { remaining?: number };
        };
        if (!cancelled && res.tenant) {
          setGuestSession(res.tenant, res.guest?.remaining ?? null);
          useChatStore.getState().setGuestRemaining(res.guest?.remaining ?? null);
        }
      } catch {
        if (!cancelled) useAuthStore.getState().clearSession();
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ctrl/Cmd+K → new chat (like ChatGPT).
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        triggerNewChat();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const path = location.pathname;
  const isShare = path.startsWith('/share/');
  const isAuthPage = ['/login', '/register', '/forgot-password', '/reset-password'].includes(path);
  const showSidebar = !isShare && !isAuthPage && (isAuthenticated || isGuest);

  const newChat = React.useCallback(() => triggerNewChat(), []);

  if (isLoading) return <BootScreen />;

  if (isShare) {
    return (
      <>
        <Routes>
          <Route path="/share/:token" element={<SharePage />} />
        </Routes>
        <Toasts />
      </>
    );
  }

  return (
    <>
      <Shell
        showSidebar={showSidebar}
        onNewChat={newChat}
      >
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/app/chat" element={<ChatPage />} />
          <Route path="/app/chat/:conversationId" element={<ChatPage />} />
          <Route path="/app/settings" element={<SettingsPage />} />
          <Route path="/app/admin/*" element={<AdminPage />} />
          <Route path="/" element={<Navigate to="/app/chat" replace />} />
          <Route path="*" element={<ChatPage />} />
        </Routes>
      </Shell>
      <Toasts />
    </>
  );
}

export default function App() {
  return <AppContent />;
}
