// ChatPage — welcome screen, streaming conversation, tool approvals,
// regenerate/edit/feedback, guest limits. All data comes from the real API.
import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';
import { useUIStore } from '../store/uiStore';
import { MessageRow } from '../components/chat/MessageList';
import { Composer } from '../components/chat/Composer';
import { ToolApprovals } from '../components/chat/ToolApprovals';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Icons } from '../components/layout/Icons';
import { Skeleton } from '../components/ui/index';
import { chatApi, agentsApi, toolsApi, guestApi, meApi, authApi, ApiError } from '../lib/api';
import type { Message, Source } from '../types/api';
import type { AgentMode, PendingTool } from '../types/chat';
import { AGENT_MODES } from '../types/chat';

const SUGGESTIONS = [
  { icon: '✍️', title: 'Write & polish', prompt: 'Help me write a clear, professional email to my team about a project update.' },
  { icon: '💡', title: 'Explain a concept', prompt: 'Explain how neural networks learn, in simple terms with a concrete example.' },
  { icon: '💻', title: 'Code something', prompt: 'Write a small TypeScript helper that debounces a function, with a usage example.' },
  { icon: '📊', title: 'Analyze & plan', prompt: 'Make a simple 4-week study plan to learn SQL from scratch, 30 minutes a day.' },
];

function greeting(userName?: string | null) {
  const h = new Date().getHours();
  const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const first = userName?.trim().split(/\s+/)[0];
  return first ? `${part}, ${first}` : part;
}

type ToolEventData = {
  toolCall?: { id: string; name: string; arguments: Record<string, unknown> };
  status?: string;
  approvalToken?: string;
  result?: unknown;
};

export function ChatPage() {
  const navigate = useNavigate();
  const { conversationId: routeConversationId } = useParams();
  const user = useAuthStore((s) => s.user);
  const tenant = useAuthStore((s) => s.tenant);
  const isGuest = useAuthStore((s) => s.isGuest);
  const setGuestSession = useAuthStore((s) => s.setGuestSession);
  const guestRemainingAuth = useAuthStore((s) => s.guestRemaining);

  const conversations = useChatStore((s) => s.conversations);
  const setConversations = useChatStore((s) => s.setConversations);
  const conversation = useChatStore((s) => s.conversation);
  const setConversation = useChatStore((s) => s.setConversation);
  const addConversation = useChatStore((s) => s.addConversation);
  const updateConversationTitle = useChatStore((s) => s.updateConversationTitle);
  const setCurrentConversation = useChatStore((s) => s.setCurrentConversation);
  const agents = useChatStore((s) => s.agents);
  const setAgents = useChatStore((s) => s.setAgents);
  const currentAgentId = useChatStore((s) => s.currentAgentId);
  const setCurrentAgent = useChatStore((s) => s.setCurrentAgent);
  const mode = useChatStore((s) => s.mode);
  const setMode = useChatStore((s) => s.setMode);
  const messages = useChatStore((s) => s.messages);
  const setMessages = useChatStore((s) => s.setMessages);
  const addMessage = useChatStore((s) => s.addMessage);
  const updateMessage = useChatStore((s) => s.updateMessage);
  const isStreaming = useChatStore((s) => s.isStreaming);
  const setStreamingState = useChatStore((s) => s.setStreamingState);
  const setActiveStream = useChatStore((s) => s.setActiveStream);
  const setStreamAbort = useChatStore((s) => s.setStreamAbort);
  const streamAbort = useChatStore((s) => s.streamAbort);
  const setComposerBusy = useChatStore((s) => s.setComposerBusy);
  const draftAttachments = useChatStore((s) => s.draftAttachments);
  const clearDraftAttachments = useChatStore((s) => s.clearDraftAttachments);
  const chatError = useChatStore((s) => s.chatError);
  const setChatError = useChatStore((s) => s.setChatError);
  const toolStates = useChatStore((s) => s.toolStates);
  const setToolState = useChatStore((s) => s.setToolState);
  const pendingTools = useChatStore((s) => s.pendingTools);
  const setPendingTools = useChatStore((s) => s.setPendingTools);
  const addPendingTool = useChatStore((s) => s.addPendingTool);
  const removePendingTool = useChatStore((s) => s.removePendingTool);
  const guestRemaining = useChatStore((s) => s.guestRemaining);
  const setGuestRemaining = useChatStore((s) => s.setGuestRemaining);
  const isLoadingConversations = useChatStore((s) => s.isLoadingConversations);
  const setLoadingConversations = useChatStore((s) => s.setLoadingConversations);

  const addToast = useUIStore((s) => s.addToast);

  const [booted, setBooted] = React.useState(false);
  const [busyToken, setBusyToken] = React.useState<string | null>(null);
  const [guestLimitHit, setGuestLimitHit] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const stickRef = React.useRef(true);

  const currentAgent = agents.find((a) => a.id === currentAgentId) || null;
  const agentHasTools = Boolean(currentAgent && (currentAgent.tools?.enabled || []).length > 0);
  const effectiveRemaining = guestRemaining ?? guestRemainingAuth;
  const visibleMessages = React.useMemo(
    () => messages.filter((m) => m.role === 'user' || m.role === 'assistant'),
    [messages],
  );

  const refreshConversations = React.useCallback(async () => {
    try {
      const { conversations: list } = await chatApi.conversations();
      setConversations(list);
    } catch { /* sidebar handles its own errors on action */ }
  }, [setConversations]);

  const refreshPending = React.useCallback(async () => {
    if (isGuest) return;
    try {
      const { pending } = await toolsApi.pending();
      setPendingTools(pending as PendingTool[]);
    } catch { /* non-critical */ }
  }, [isGuest, setPendingTools]);

  // Initial load: agents, conversations, pending approvals, guest session.
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingConversations(true);
      try {
        if (isGuest) {
          try {
            const res = (await guestApi.me()) as { tenant: typeof tenant; agent?: { id: string }; guest?: { remaining: number } };
            if (!cancelled && res.tenant) setGuestSession(res.tenant, res.guest?.remaining ?? null);
            if (!cancelled && res.guest?.remaining != null) setGuestRemaining(res.guest.remaining);
            if (!cancelled && res.agent?.id) setCurrentAgent(res.agent.id);
          } catch {
            try {
              const res = (await guestApi.session()) as { tenant: typeof tenant; agent?: { id: string }; guest?: { remaining: number } };
              if (!cancelled && res.tenant) setGuestSession(res.tenant, res.guest?.remaining ?? null);
              if (!cancelled && res.guest?.remaining != null) setGuestRemaining(res.guest.remaining);
              if (!cancelled && res.agent?.id) setCurrentAgent(res.agent.id);
            } catch { /* guest unavailable — backend message surfaces on send */ }
          }
        }
        try {
          const { agents: list } = await agentsApi.list();
          if (!cancelled) {
            setAgents(list);
            const current = useChatStore.getState().currentAgentId;
            if (!current && list.length) {
              const guestDefault = list.find((a) => a.isGuestDefault);
              setCurrentAgent((guestDefault || list[0]).id);
            }
          }
        } catch {
          if (!cancelled && !isGuest) {
            // Session may have expired — bounce to login via boot check in App.
          }
        }
        await refreshConversations();
        await refreshPending();
      } finally {
        if (!cancelled) {
          setBooted(true);
          setLoadingConversations(false);
        }
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync theme from the signed-in user's saved preference (once per session).
  React.useEffect(() => {
    if (!user?.theme?.mode) return;
    const ui = useUIStore.getState();
    if (ui.theme !== user.theme.mode) ui.setTheme(user.theme.mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Auto-scroll: stick to bottom while streaming / near bottom.
  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (stickRef.current && visibleMessages.length > 0) el.scrollTop = el.scrollHeight;
  }, [visibleMessages, pendingTools.length, booted]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
  };

  const newChat = React.useCallback(() => {
    streamAbort?.abort();
    navigate('/app/chat');
    setStreamAbort(null);
    setStreamingState(false);
    setActiveStream(null);
    setConversation(null);
    setCurrentConversation(null);
    setMessages([]);
    setChatError(null);
    setComposerBusy(false);
    clearDraftAttachments();
    setPendingTools([]);
    setGuestLimitHit(false);
    stickRef.current = true;
    textareaFocus();
  }, [streamAbort, navigate, setConversation, setCurrentConversation, setMessages, setChatError, setComposerBusy, clearDraftAttachments, setPendingTools, setStreamingState, setActiveStream, setStreamAbort]);

  // Expose newChat to the sidebar via a custom event (Shell/Sidebar are siblings).
  React.useEffect(() => {
    const handler = () => newChat();
    window.addEventListener('peaceai:new-chat', handler);
    return () => window.removeEventListener('peaceai:new-chat', handler);
  }, [newChat]);

  const textareaFocus = () => {
    const el = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Message PeaceAi"]');
    el?.focus();
  };

  const applyToolEvent = React.useCallback((data: ToolEventData) => {
    const call = data.toolCall;
    if (!call?.id) return;
    if (data.status === 'pending' && data.approvalToken) {
      setToolState(call.id, { status: 'pending', token: data.approvalToken, toolCall: call });
      addPendingTool({
        token: data.approvalToken,
        conversationId: useChatStore.getState().currentConversationId || '',
        toolCall: call,
      });
    } else if (data.status === 'done') {
      setToolState(call.id, { status: 'done', toolCall: call, result: data.result });
    }
    // refresh pending list from server (source of truth)
    void refreshPending();
  }, [addPendingTool, refreshPending, setToolState]);

  const sendText = React.useCallback(async (raw: string, opts?: { attachments?: { name: string; text: string }[]; replaceConversationId?: string }) => {
    const text = raw.trim();
    const attachments = opts?.attachments ?? draftAttachments.filter((a) => !a.error).map((a) => ({ name: a.name, text: a.text }));

    // ---------- Slash commands ----------
    if (text.startsWith('/')) {
      const [cmd, ...rest] = text.slice(1).split(/\s+/);
      const arg = rest.join(' ').trim();

      const handleCommand = (command: string, argument: string) => {
        switch (command) {
          case 'new':
            newChat();
            addToast({ type: 'info', message: 'Started a new conversation' });
            return true;
          case 'clear':
            if (conversation?.id) {
              setMessages([]);
              updateConversationTitle(conversation.id, 'New conversation');
              addToast({ type: 'info', message: 'Conversation cleared' });
            } else {
              setMessages([]);
              addToast({ type: 'info', message: 'Messages cleared' });
            }
            return true;
          case 'mode': {
            const validModes: AgentMode[] = ['ask', 'plan', 'build'];
            if (!argument || !validModes.includes(argument as AgentMode)) {
              addToast({ type: 'error', message: `Usage: /mode ${validModes.join('|')}` });
              return true;
            }
            setMode(argument as AgentMode);
            addToast({ type: 'success', message: `Mode set to ${argument}` });
            return true;
          }
          case 'agent': {
            if (!argument) {
              addToast({ type: 'error', message: 'Usage: /agent <name or id>' });
              return true;
            }
            const target = agents.find(
              (a) => a.id === argument || a.name?.toLowerCase() === argument.toLowerCase()
            );
            if (!target) {
              addToast({ type: 'error', message: `Agent not found: ${argument}` });
              return true;
            }
            setCurrentAgent(target.id);
            addToast({ type: 'success', message: `Agent switched to ${target.name}` });
            return true;
          }
          case 'help': {
            const help = [
              '/new — Start a new conversation',
              '/clear — Clear the current conversation',
              '/mode <ask|plan|build> — Switch assistant mode',
              '/agent <name|id> — Switch AI agent',
              '/help — Show this help',
            ].join('\n');
            addMessage({
              id: `local-slash-help-${Date.now()}`,
              role: 'assistant',
              content: `\`\`\`\n${help}\n\`\`\``,
              ts: new Date().toISOString(),
              toolCalls: [],
              sources: [],
            });
            setActiveStream(null);
            setStreamingState(false);
            return true;
          }
          default:
            addToast({ type: 'error', message: `Unknown command: /${command}. Type /help for commands.` });
            return true;
        }
      };

      if (handleCommand(cmd, arg)) {
        clearDraftAttachments();
        textareaFocus();
        return;
      }
    }

    const agentId = currentAgent?.id || currentAgentId || agents[0]?.id;
    if (!agentId) {
      setChatError('No AI agent is available yet. Ask an admin to configure a provider and agent, then try again.');
      return;
    }
    if (!text && !attachments.length) return;

    const modeTools = AGENT_MODES[mode].allowedTools;
    const toolNames = mode === 'ask' ? [] : modeTools;
    void toolNames; // Modes are a UI affordance; the backend enforces the agent's tool policy.

    const abort = new AbortController();
    setStreamAbort(abort);
    setStreamingState(true);
    setComposerBusy(true);
    setChatError(null);
    setGuestLimitHit(false);
    stickRef.current = true;

    const nowIso = new Date().toISOString();
    const userMsg: Message = {
      id: `local-user-${Date.now()}`,
      role: 'user',
      content: text || (attachments.length ? `Attached ${attachments.length} file(s)` : ''),
      ts: nowIso,
    };
    const assistantMsg: Message = {
      id: `local-assistant-${Date.now()}`,
      role: 'assistant',
      content: '',
      ts: nowIso,
      toolCalls: [],
      sources: [],
    };
    setMessages([...useChatStore.getState().messages, userMsg, assistantMsg]);
    setActiveStream({ streamKey: assistantMsg.id, acc: '', firstDelta: true });

    let acc = '';
    let streamError: string | null = null;
    let doneConversation: Message[] | null = null;
    let metaConversationId: string | null = opts?.replaceConversationId || useChatStore.getState().currentConversationId;

    try {
      const body: Parameters<typeof chatApi.streamMessage>[0] = {
        agentId,
        message: text || undefined,
        conversationId: metaConversationId || undefined,
        attachments: attachments.length ? attachments : undefined,
      };
      await chatApi.streamMessage(body, {
        onMeta: (data) => {
          if (data.conversationId) {
            metaConversationId = data.conversationId;
            setCurrentConversation(data.conversationId);
            if (window.location.pathname !== `/app/chat/${encodeURIComponent(data.conversationId)}`) {
              navigate(`/app/chat/${encodeURIComponent(data.conversationId)}`, { replace: true });
            }
          }
          if (data.userMessageId) updateMessage(userMsg.id, { id: data.userMessageId });
          if (data.assistantMessageId) updateMessage(assistantMsg.id, { id: data.assistantMessageId });
        },
        onDelta: (data) => {
          acc += data.text || '';
          updateMessage(assistantMsg.id, { content: acc });
          setActiveStream({ streamKey: assistantMsg.id, acc, firstDelta: false });
        },
        onSources: (data) => {
          updateMessage(assistantMsg.id, { sources: (data.sources || []) as Source[] });
        },
        onTool: (data) => applyToolEvent(data as ToolEventData),
        onDone: (data) => {
          const conv = (data as { conversation?: { messages?: Message[]; id: string } })?.conversation;
          if (conv?.messages) doneConversation = conv.messages;
          if (conv?.id) {
            metaConversationId = conv.id;
            setCurrentConversation(conv.id);
          }
        },
        onGuest: (data) => {
          if (typeof data.remaining === 'number') {
            setGuestRemaining(data.remaining);
            useAuthStore.getState().setGuestRemaining(data.remaining);
          }
        },
        onError: (data) => {
          streamError = data.message || 'The model could not complete this response.';
        },
      }, abort.signal);

      if (streamError) throw new Error(streamError);

      if (doneConversation) {
        setMessages(doneConversation);
        const convId = metaConversationId;
        if (convId) {
          try {
            const { conversation: fresh } = await chatApi.getConversation(convId);
            setConversation(fresh);
          } catch { /* keep streamed messages */ }
        }
      } else if (metaConversationId) {
        try {
          const { conversation: fresh } = await chatApi.getConversation(metaConversationId);
          setConversation(fresh);
          addConversation(fresh);
        } catch { /* keep local messages */ }
      }
      await refreshConversations();
    } catch (err) {
      const aborted = abort.signal.aborted || (err instanceof DOMException && err.name === 'AbortError');
      if (aborted) {
        updateMessage(assistantMsg.id, { content: acc ? `${acc}\n\n_Generation stopped._` : '' });
      } else {
        const message = err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Something went wrong';
        const code = err instanceof ApiError ? err.code : '';
        if (code === 'guest_limit_reached' || /limit|quota|free preview/i.test(message)) {
          setGuestLimitHit(true);
        }
        setChatError(message);
        // Remove the empty placeholder if nothing streamed.
        if (!acc) {
          setMessages(useChatStore.getState().messages.filter((m) => m.id !== assistantMsg.id));
        } else {
          updateMessage(assistantMsg.id, { content: `${acc}\n\n⚠️ ${message}` });
        }
      }
    } finally {
      setStreamingState(false);
      setComposerBusy(false);
      setActiveStream(null);
      setStreamAbort(null);
      void refreshPending();
      textareaFocus();
    }
  }, [
    navigate, currentAgent, currentAgentId, agents, draftAttachments, mode,
    setChatError, setStreamingState, setComposerBusy, setActiveStream, setStreamAbort,
    setMessages, updateMessage, setCurrentConversation, setConversation, addConversation,
    updateConversationTitle, setMode, setCurrentAgent, addMessage,
    setGuestRemaining, applyToolEvent, refreshConversations, refreshPending, addToast,
  ]);

  React.useEffect(() => {
    if (!booted || !routeConversationId || conversation?.id === routeConversationId) return;
    let cancelled = false;
    (async () => {
      try {
        const { conversation: loaded } = await chatApi.getConversation(routeConversationId);
        if (cancelled) return;
        setConversation(loaded);
        addConversation(loaded);
        if (loaded.agentId) setCurrentAgent(loaded.agentId);
        setChatError(null);
      } catch (err) {
        if (cancelled) return;
        setChatError(err instanceof ApiError ? err.message : 'Could not open conversation');
        navigate('/app/chat', { replace: true });
      }
    })();
    return () => { cancelled = true; };
  }, [booted, routeConversationId, conversation?.id, setConversation, addConversation, setCurrentAgent, setChatError, navigate]);

  const stopGeneration = () => streamAbort?.abort();

  const handleSend = (text: string) => {
    void sendText(text);
  };

  const handleRegenerate = async () => {
    const conv = conversation || (currentConversationIdForRegen() ? null : null);
    const convId = conv?.id || useChatStore.getState().currentConversationId;
    if (!convId || isStreaming) return;
    try {
      const { conversation: fresh } = await chatApi.regenerate(convId);
      setConversation(fresh);
      await refreshConversations();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Regeneration failed' });
    }
  };
  const currentConversationIdForRegen = () => useChatStore.getState().currentConversationId;

  const handleEditResend = async (content: string) => {
    const convId = useChatStore.getState().currentConversationId;
    // Editing branches: start a fresh conversation seeded with the edited ask.
    // (Backend keeps a single linear history; we never silently rewrite it.)
    if (convId) {
      navigate('/app/chat', { replace: true });
      setConversation(null);
      setCurrentConversation(null);
      setMessages([]);
    }
    await sendText(content);
  };

  const handleFeedback = async (messageId: string, rating: number) => {
    const convId = useChatStore.getState().currentConversationId;
    if (!convId || isGuest) return;
    try {
      await meApi.feedback({ rating, messageId, conversationId: convId });
    } catch { /* feedback is best-effort */ }
  };

  const resolveApproval = async (token: string, action: 'approve' | 'deny') => {
    const pending = pendingTools.find((p) => p.token === token);
    if (pending?.toolCall?.id) {
      setToolState(pending.toolCall.id, {
        status: action === 'approve' ? 'running' : 'denied',
        token,
        toolCall: pending.toolCall,
      });
    }
    setBusyToken(token);
    try {
      const res = await toolsApi.approve(token, action);
      removePendingTool(token);
      if (pending?.toolCall?.id) {
        setToolState(pending.toolCall.id, {
          status: action === 'deny' ? 'denied' : 'done',
          toolCall: pending.toolCall,
          result: res.result,
        });
      }
      if (res.conversation) {
        setConversation(res.conversation);
      } else if (res.reply) {
        addMessage({ id: `local-${Date.now()}`, role: 'assistant', content: res.reply, ts: new Date().toISOString() });
      }
      if (res.pending) setPendingTools(res.pending as PendingTool[]);
      await refreshConversations();
      addToast({ type: 'success', message: action === 'approve' ? 'Tool executed' : 'Tool denied' });
    } catch (err) {
      if (pending?.toolCall?.id) {
        setToolState(pending.toolCall.id, { status: 'error', toolCall: pending.toolCall });
      }
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Approval failed' });
      await refreshPending();
    } finally {
      setBusyToken(null);
    }
  };

  const isEmpty = visibleMessages.length === 0 && !isLoadingConversations;
  const lastAssistantId = [...visibleMessages].reverse().find((m) => m.role === 'assistant')?.id;
  void toolStates;
  void conversations;

  return (
    <div className="flex h-full flex-col">
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="chat-scroll flex-1 overflow-y-auto"
        aria-label="Conversation"
      >
        {!booted || isLoadingConversations ? (
          <div className="mx-auto max-w-3xl px-4 py-10 space-y-4" aria-label="Loading conversations">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-16 w-3/4 ml-auto" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : isEmpty ? (
          <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center px-4 py-6 text-center fade-up">
            <BrandLogo size="md" className="mb-3" />
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {greeting(user?.name)}
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-muted max-w-xl">
              {currentAgent
                ? <>I’m running as <span className="text-text font-medium">{currentAgent.name}</span>{currentAgent.model ? <> using <span className="text-text font-medium">{currentAgent.model}</span></> : null}. Ask me anything, or attach a document to analyze.</>
                : 'Ask me anything to get started.'}
            </p>
            {isGuest ? (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-full border border-border bg-surface-2 px-4 py-2 text-xs text-text-soft">
                <Icons.Lock className="w-3.5 h-3.5 text-accent-text" />
                <span>You’re browsing as a guest{effectiveRemaining != null ? ` — ${effectiveRemaining} message${effectiveRemaining === 1 ? '' : 's'} left` : ''}. </span>
                <button type="button" onClick={() => navigate('/login')} className="font-semibold text-accent-text hover:underline">Sign in to save chats</button>
              </div>
            ) : null}
            <div className="mt-5 grid w-full grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => void sendText(s.prompt)}
                  className="suggestion-card rounded-xl border border-border bg-surface px-4 py-3 text-left"
                >
                  <span className="text-lg" aria-hidden="true">{s.icon}</span>
                  <span className="block mt-1 text-sm font-semibold">{s.title}</span>
                  <span className="block mt-0.5 text-sm text-muted leading-snug">{s.prompt}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
            <div className="space-y-6">
              {visibleMessages.map((m) => (
                <MessageRow
                  key={m.id}
                  message={m}
                  isStreaming={isStreaming && m.id === lastAssistantId && m.role === 'assistant'}
                  isLastAssistant={!isStreaming && m.id === lastAssistantId && m.role === 'assistant'}
                  onRegenerate={handleRegenerate}
                  onEditResend={(content) => void handleEditResend(content)}
                  onFeedback={(id, rating) => void handleFeedback(id, rating)}
                />
              ))}
            </div>

            <div className="mt-6">
              <ToolApprovals
                pending={pendingTools.filter((p) => !conversation?.id || p.conversationId === conversation.id || !p.conversationId)}
                busyToken={busyToken}
                onApprove={(t) => void resolveApproval(t, 'approve')}
                onDeny={(t) => void resolveApproval(t, 'deny')}
              />
            </div>

            {guestLimitHit || (isGuest && effectiveRemaining != null && effectiveRemaining <= 0) ? (
              <div className="mt-6 rounded-2xl border border-warn/40 bg-warn/5 px-4 py-4 text-center fade-up" role="alert">
                <p className="text-sm font-semibold">Guest limit reached</p>
                <p className="text-sm text-text-soft mt-1">
                  You’ve used your free guest messages. Sign in or create an account to keep chatting — your history stays private to you.
                </p>
                <div className="flex flex-wrap justify-center gap-2 mt-3">
                  <button type="button" onClick={() => navigate('/login')} className="btn btn-sm btn-primary">Sign in</button>
                  <button type="button" onClick={() => navigate('/register')} className="btn btn-sm">Create account</button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <div className="border-t border-border-soft bg-bg">
        <div className="mx-auto w-full max-w-3xl px-3 sm:px-4 pt-3 pb-3 sm:pb-4">
          {chatError ? (
            <div className="alert alert-error mb-3 fade-up" role="alert">
              <span className="flex-1 min-w-0">{chatError}</span>
              <button type="button" className="icon-btn icon-btn-sm flex-shrink-0" onClick={() => setChatError(null)} aria-label="Dismiss error">
                <Icons.X className="w-4 h-4" />
              </button>
            </div>
          ) : null}
          <Composer onSend={handleSend} onStop={stopGeneration} isStreaming={isStreaming} agentHasTools={agentHasTools} />
          <p className="mt-2 text-center text-[11px] text-muted">
            {isGuest && effectiveRemaining != null
              ? `${effectiveRemaining} guest message${effectiveRemaining === 1 ? '' : 's'} remaining · `
              : ''}
            {currentAgent ? `${currentAgent.name}${currentAgent.model ? ` · ${currentAgent.model}` : ''} · ` : ''}
            PeaceAi can make mistakes — check important answers.
          </p>
        </div>
      </div>
    </div>
  );
}

// Keep a stable reference for the sidebar "New chat" action wired through App.
export function triggerNewChat() {
  window.dispatchEvent(new Event('peaceai:new-chat'));
}

// Re-export so App can sync theme after login without importing the store twice.
export { authApi };
