// Shell Component - Main layout wrapper
import * as React from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useUIStore } from '../../store/uiStore';

interface ShellProps {
  children: React.ReactNode;
  showSidebar: boolean;
  isMobile: boolean;
  onSetMobile: (isMobile: boolean) => void;
}

export function Shell({ children, showSidebar, isMobile, onSetMobile }: ShellProps) {
  const { sidebarOpen, setSidebarOpen, toggleSidebar } = useUIStore();
  
  React.useEffect(() => {
    onSetMobile(isMobile);
  }, [isMobile, onSetMobile]);
  
  return (
    <div className="flex h-screen bg-bg text-text">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && isMobile && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}
      
      {/* Sidebar (only for chat view, desktop) */}
      {showSidebar && !isMobile && <Sidebar onToggle={toggleSidebar} isOpen={sidebarOpen} />}
      
      {/* Main Content */}
      <div className={`flex-1 flex flex-col overflow-hidden relative ${isMobile && sidebarOpen ? 'filter blur-sm' : ''}`}>
        <Topbar onToggleSidebar={toggleSidebar} isSidebarOpen={sidebarOpen} />
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {children}
        </main>
      </div>
      
      {/* Mobile sidebar - positioned absolutely */}
      {showSidebar && isMobile && sidebarOpen && (
        <div className="fixed inset-y-0 left-0 z-50 w-64 bg-surface border-r border-border-soft transform transition-transform duration-300 translate-x-0 lg:hidden shadow-xl">
          <Sidebar onToggle={toggleSidebar} isOpen={true} isCollapsed={false} />
        </div>
      )}
    </div>
  );
}