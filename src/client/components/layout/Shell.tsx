// App shell: responsive sidebar + topbar + main column.
// Desktop ≥1024px: static sidebar (collapsible to rail). Mobile: overlay drawer.
import * as React from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useUIStore } from '../../store/uiStore';

interface ShellProps {
  children: React.ReactNode;
  showSidebar: boolean;
  onNewChat?: () => void;
  onSelectConversation?: (id: string) => void;
}

export function Shell({ children, showSidebar, onNewChat, onSelectConversation }: ShellProps) {
  const sidebarOpen = useUIStore((s) => s.sidebarOpen);
  const sidebarCollapsed = useUIStore((s) => s.sidebarCollapsed);
  const isMobile = useUIStore((s) => s.isMobile);
  const setSidebarOpen = useUIStore((s) => s.setSidebarOpen);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const setSidebarCollapsed = useUIStore((s) => s.setSidebarCollapsed);
  const setMobile = useUIStore((s) => s.setMobile);
  const wasMobile = React.useRef(isMobile);

  React.useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const handler = () => {
      const mobile = mq.matches;
      setMobile(mobile);
      if (mobile) setSidebarOpen(false);
      else if (wasMobile.current) setSidebarOpen(true);
      wasMobile.current = mobile;
    };
    handler();
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [setMobile, setSidebarOpen]);

  const handleToggle = () => {
    if (isMobile) {
      toggleSidebar();
    } else if (sidebarCollapsed) {
      setSidebarCollapsed(false);
      setSidebarOpen(true);
    } else {
      setSidebarOpen(!sidebarOpen);
    }
  };

  return (
    <div className="flex h-[100dvh] bg-bg text-text overflow-hidden">
      {showSidebar && !isMobile && sidebarOpen ? (
        <Sidebar
          isOpen={sidebarOpen}
          isCollapsed={sidebarCollapsed}
          onToggle={handleToggle}
          onNewChat={onNewChat}
          onSelectConversation={onSelectConversation}
        />
      ) : null}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {showSidebar ? <Topbar onToggleSidebar={handleToggle} /> : null}
        <main className="flex-1 overflow-y-auto min-h-0">{children}</main>
      </div>

      {showSidebar && isMobile && sidebarOpen ? (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px] lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="fixed inset-y-0 left-0 z-50 lg:hidden shadow-pop fade-up">
            <Sidebar
              isOpen
              isCollapsed={false}
              onToggle={() => setSidebarOpen(false)}
              onNewChat={onNewChat}
              onSelectConversation={onSelectConversation}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}