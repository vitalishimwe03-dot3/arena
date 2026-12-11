// App.tsx - Main application with routing
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { useUIStore } from './store/uiStore';
import { ChatPage } from './pages/ChatPage';
import { SettingsPage } from './pages/SettingsPage';
import { AdminPage } from './pages/AdminPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { Shell } from './components/layout/Shell';
import { Toasts } from './components/ui/Toasts';

function AppContent() {
  const location = useLocation();
  const { isAuthenticated, isGuest } = useAuthStore();
  const { setMobile } = useUIStore();
  
  const isChatRoute = location.pathname.startsWith('/app/chat');
  const showSidebar = isChatRoute && !isGuest;

  return (
    <Shell showSidebar={showSidebar} isMobile={window.innerWidth < 900} onSetMobile={setMobile}>
      {isAuthenticated || isGuest ? (
        <>
          <Routes>
            <Route path="/app/chat" element={<ChatPage />} />
            <Route path="/app/settings" element={<SettingsPage />} />
            <Route path="/app/admin/*" element={<AdminPage />} />
            <Route path="*" element={<ChatPage />} />
          </Routes>
        </>
      ) : (
        <>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="*" element={<LoginPage />} />
          </Routes>
        </>
      )}
    </Shell>
  );
}

export default function App() {
  const { isLoading } = useAuthStore();
  
  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center surface">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-gradient-to-r from-purple-600 to-cyan-500 flex items-center justify-center">
            <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-text">PeaceAI</h2>
          <p className="text-muted">Loading workspace…</p>
        </div>
      </div>
    );
  }
  
  return (
    <BrowserRouter>
      <AppContent />
      <Toasts />
    </BrowserRouter>
  );
}