// Topbar: sidebar toggle, current agent/model picker, conversation title,
// share, theme and account menu.
import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useUIStore } from '../../store/uiStore';
import { useAuthStore } from '../../store/authStore';
import { useChatStore } from '../../store/chatStore';
import { Icons } from './Icons';
import { Dropdown, MenuItem, Modal, Button, Avatar } from '../ui/index';
import { authApi } from '../../lib/api';

interface TopbarProps {
  onToggleSidebar: () => void;
  onShare?: () => void;
  isSidebarOpen?: boolean;
}

export function Topbar({ onToggleSidebar, onShare }: TopbarProps) {
  const navigate = useNavigate();
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);
  const addToast = useUIStore((s) => s.addToast);
  const user = useAuthStore((s) => s.user);
  const tenant = useAuthStore((s) => s.tenant);
  const isGuest = useAuthStore((s) => s.isGuest);
  const clearSession = useAuthStore((s) => s.clearSession);
  const agents = useChatStore((s) => s.agents);
  const currentAgentId = useChatStore((s) => s.currentAgentId);
  const setCurrentAgent = useChatStore((s) => s.setCurrentAgent);
  const conversation = useChatStore((s) => s.conversation);
  const resetChat = useChatStore((s) => s.reset);
  const [shareOpen, setShareOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const currentAgent = agents.find((a) => a.id === currentAgentId) || agents[0];
  const appName = tenant?.branding?.appName || 'PeaceAi';
  const shareUrl = conversation && typeof window !== 'undefined'
    ? `${window.location.origin}/app/chat/${encodeURIComponent(conversation.id)}`
    : '/app/chat';

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      addToast({ type: 'error', message: 'Could not copy the link' });
    }
  };

  const logout = async () => {
    try { await authApi.logout(); } catch { /* noop */ }
    clearSession();
    resetChat();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-1.5 sm:gap-2 border-b border-border-soft bg-bg/85 backdrop-blur px-2.5 sm:px-4">
      <button
        type="button"
        onClick={onToggleSidebar}
        className="icon-btn lg:hidden"
        aria-label="Toggle navigation"
      >
        <Icons.Menu className="w-5 h-5" />
      </button>
      <button
        type="button"
        onClick={onToggleSidebar}
        className="icon-btn hidden lg:inline-flex"
        aria-label="Toggle sidebar"
        title="Toggle sidebar"
      >
        <Icons.PanelLeft className="w-5 h-5" />
      </button>

      <Dropdown
        align="left"
        trigger={
          <button type="button" className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold hover:bg-surface-2 transition-colors max-w-[46vw]" aria-label="Switch agent or model">
            <span className="truncate">{currentAgent?.name || appName}</span>
            {currentAgent?.model ? <span className="hidden md:inline truncate text-xs font-normal text-muted">· {currentAgent.model}</span> : null}
            <Icons.ChevronDown className="w-4 h-4 text-muted flex-shrink-0" />
          </button>
        }
      >
        {agents.length ? agents.map((a) => (
          <MenuItem key={a.id} icon={<Icons.Spark className="w-4 h-4" />} onClick={() => setCurrentAgent(a.id)}>
            <span className="flex items-center gap-2">
              <span className="truncate">{a.name}{a.model ? <span className="text-muted"> · {a.model}</span> : null}</span>
              {a.id === currentAgent?.id ? <Icons.Check className="w-4 h-4 text-accent-text flex-shrink-0" /> : null}
            </span>
          </MenuItem>
        )) : (
          <div className="px-2.5 py-2 text-xs text-muted">No agents available</div>
        )}
      </Dropdown>

      {conversation?.title && conversation.title !== 'New conversation' ? (
        <span className="hidden md:block min-w-0 flex-1 truncate text-sm text-muted px-1">{conversation.title}</span>
      ) : <span className="flex-1" />}

      <div className="flex items-center gap-1 sm:gap-1.5 ml-auto">
        {conversation ? (
          <button
            type="button"
            onClick={() => (onShare ? onShare() : setShareOpen(true))}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-text-soft hover:bg-surface-2 transition-colors"
          >
            <Icons.Share className="w-4 h-4" />
            <span className="hidden sm:inline">Share</span>
          </button>
        ) : null}
        {isGuest ? (
          <Button variant="primary" size="sm" onClick={() => navigate('/login')}>Sign in</Button>
        ) : null}
        <button type="button" onClick={toggleTheme} className="icon-btn" aria-label="Toggle theme" title="Toggle theme">
          {theme === 'dark' ? <Icons.Sun className="w-5 h-5" /> : <Icons.Moon className="w-5 h-5" />}
        </button>
        <Dropdown
          align="right"
          trigger={
            <button type="button" className="icon-btn !p-0" aria-label="Account menu" title="Account">
              <Avatar src={user?.oauthPicture} text={(user?.name?.trim()?.[0] || appName?.[0] || 'P').toUpperCase()} size="sm" />
            </button>
          }
        >
          <div className="px-2.5 py-2 border-b border-border-soft mb-1">
            <div className="truncate text-sm font-semibold">{user?.name || 'Guest'}</div>
            <div className="truncate text-xs text-muted">{user?.email || 'Guest session'}</div>
          </div>
          <MenuItem icon={<Icons.Settings className="w-4 h-4" />} onClick={() => navigate('/app/settings')}>Settings</MenuItem>
          {user?.role === 'admin' || user?.isPlatformAdmin ? (
            <MenuItem icon={<Icons.Shield className="w-4 h-4" />} onClick={() => navigate('/app/admin')}>Admin</MenuItem>
          ) : null}
          <MenuItem icon={<Icons.Moon className="w-4 h-4" />} onClick={toggleTheme}>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</MenuItem>
          {isGuest ? (
            <MenuItem icon={<Icons.User className="w-4 h-4" />} onClick={() => navigate('/login')}>Sign in</MenuItem>
          ) : (
            <MenuItem icon={<Icons.Logout className="w-4 h-4" />} onClick={() => void logout()}>Sign out</MenuItem>
          )}
        </Dropdown>
      </div>

      <Modal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title="Share this chat"
        footer={<Button variant="secondary" onClick={() => setShareOpen(false)}>Done</Button>}
      >
        <p className="text-sm text-text-soft">
          Copy a link to this conversation. It opens in your PeaceAi workspace;
          access is still limited by your account and workspace permissions.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <input readOnly value={shareUrl} className="flex-1 min-w-0 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm" aria-label="Chat link" />
          <Button onClick={() => void copyShare()}>{copied ? 'Copied' : 'Copy link'}</Button>
        </div>
      </Modal>
    </header>
  );
}