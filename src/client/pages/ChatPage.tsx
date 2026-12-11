// ChatPage - Main chat interface
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';
import { useUIStore } from '../store/uiStore';

export function ChatPage() {
  const { isGuest } = useAuthStore();
  const { setConversations, conversations } = useChatStore();
  const { theme, toggleTheme } = useUIStore();

  React.useEffect(() => {
    // Load conversations on mount
    setConversations([]);
  }, [setConversations]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto p-6">
        <div className="text-center py-20">
          <div className="w-16 h-16 rounded-full bg-gradient-to-r from-purple-600 to-cyan-500 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-text">Hello, I'm PeaceAI</h2>
          <p className="text-muted mt-2">What would you like to accomplish today?</p>
          {isGuest && (
            <p className="text-muted mt-4 text-sm">You're chatting as a guest. Sign in to save your conversations.</p>
          )}
        </div>
      </div>
    </div>
  );
}