// Sidebar Component
import { useNavigate } from 'react-router-dom';
import { useUIStore } from '../../store/uiStore';
import { useAuthStore } from '../../store/authStore';
import { useChatStore } from '../../store/chatStore';
import { BrandLogo } from './BrandLogo';
import { Icons } from './Icons';

interface SidebarProps {
  onToggle: () => void;
  isOpen: boolean;
}

export function Sidebar({ onToggle, isOpen }: SidebarProps) {
  const navigate = useNavigate();
  const { tenant } = useAuthStore();
  const { theme, toggleTheme } = useUIStore();
  
  const navItems = [
    { href: '/app/chat', label: 'Chat', icon: <Icons.Chat />, key: 'chat' },
    { href: '/app/admin/overview', label: 'Admin', icon: <Icons.Settings />, key: 'admin' },
    { href: '/app/settings', label: 'Settings', icon: <Icons.User />, key: 'settings' },
  ];
  
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 w-64 bg-surface border-r border-border-soft transition-transform duration-300 ease-in-out transform ${isOpen ? 'translate-x-0' : '-translate-x-full'} lg:relative lg:translate-x-0 lg:static lg:z-auto lg:border-r lg:border-border-soft`}
      aria-label="Main navigation"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-4 py-4 border-b border-border-soft">
          <div className="flex items-center gap-2">
            <BrandLogo size="sm" />
            <span className="text-sm font-bold">{tenant?.branding?.appName || 'PeaceAI'}</span>
          </div>
          <button
            onClick={onToggle}
            className="p-2 text-muted hover:text-text transition-colors lg:hidden"
            aria-label="Toggle sidebar"
          >
            <Icons.Menu />
          </button>
        </div>
        
        <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.key}
              onClick={() => navigate(item.href)}
              className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-text-soft hover:bg-surface-2 hover:text-text"
            >
              <span className="w-5 text-center">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        
        <div className="px-4 py-4 border-t border-border-soft">
          <button
            onClick={toggleTheme}
            className="flex items-center gap-3 p-2 rounded-lg hover:bg-surface-2 transition-colors"
          >
            <span className="w-5 text-center">{theme === 'dark' ? <Icons.Moon /> : <Icons.Sun />}</span>
            <span className="text-sm">{theme === 'dark' ? 'Dark mode' : 'Light mode'}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}