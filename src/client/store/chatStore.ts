// Chat Store — conversations, messages, streaming and composer state.
import { create } from 'zustand';
import type { Conversation, Message, Agent, Source } from '../types/api';
import type { ToolState, PendingTool, Attachment, AgentMode, StreamingState } from '../types/chat';

interface ChatState {
  conversations: Conversation[];
  currentConversationId: string | null;
  conversation: Conversation | null;
  isLoadingConversations: boolean;
  agents: Agent[];
  currentAgentId: string | null;
  isLoadingAgents: boolean;
  mode: AgentMode;
  messages: Message[];
  messageSources: Record<string, Source[]>;
  toolStates: Record<string, ToolState>;
  pendingTools: PendingTool[];
  activeStream: StreamingState | null;
  streamAbort: AbortController | null;
  isStreaming: boolean;
  composerBusy: boolean;
  draftAttachments: Attachment[];
  chatError: string | null;
  guestRemaining: number | null;
  feedbackByMessage: Record<string, number>;

  setConversations: (conversations: Conversation[]) => void;
  setCurrentConversation: (id: string | null) => void;
  setConversation: (conversation: Conversation | null) => void;
  addConversation: (conversation: Conversation) => void;
  removeConversation: (id: string) => void;
  updateConversationTitle: (id: string, title: string) => void;
  setConversationArchived: (id: string, archived: boolean) => void;
  setLoadingConversations: (loading: boolean) => void;
  setAgents: (agents: Agent[]) => void;
  setCurrentAgent: (id: string | null) => void;
  setLoadingAgents: (loading: boolean) => void;
  setMode: (mode: AgentMode) => void;
  addMessage: (message: Message) => void;
  setMessages: (messages: Message[]) => void;
  updateMessage: (id: string, patch: Partial<Message>) => void;
  setStreamingState: (streaming: boolean) => void;
  setActiveStream: (stream: StreamingState | null) => void;
  setStreamAbort: (abort: AbortController | null) => void;
  updateStreamingContent: (text: string) => void;
  setMessageSources: (messageId: string, sources: Source[]) => void;
  clearMessageSources: (messageId: string) => void;
  setToolState: (toolId: string, state: ToolState) => void;
  removeToolState: (toolId: string) => void;
  setPendingTools: (tools: PendingTool[]) => void;
  addPendingTool: (tool: PendingTool) => void;
  removePendingTool: (token: string) => void;
  setComposerBusy: (busy: boolean) => void;
  setDraftAttachments: (attachments: Attachment[]) => void;
  addDraftAttachment: (attachment: Attachment) => void;
  removeDraftAttachment: (index: number) => void;
  clearDraftAttachments: () => void;
  setChatError: (error: string | null) => void;
  setGuestRemaining: (remaining: number | null) => void;
  setFeedback: (messageId: string, rating: number) => void;
  reset: () => void;
}

const initialState = {
  conversations: [] as Conversation[],
  currentConversationId: null as string | null,
  conversation: null as Conversation | null,
  isLoadingConversations: false,
  agents: [] as Agent[],
  currentAgentId: null as string | null,
  isLoadingAgents: false,
  mode: 'ask' as AgentMode,
  messages: [] as Message[],
  messageSources: {} as Record<string, Source[]>,
  toolStates: {} as Record<string, ToolState>,
  pendingTools: [] as PendingTool[],
  activeStream: null as StreamingState | null,
  streamAbort: null as AbortController | null,
  isStreaming: false,
  composerBusy: false,
  draftAttachments: [] as Attachment[],
  chatError: null as string | null,
  guestRemaining: null as number | null,
  feedbackByMessage: {} as Record<string, number>,
};

export const useChatStore = create<ChatState>()((set) => ({
  ...initialState,
  setConversations: (conversations) => set({ conversations }),
  setCurrentConversation: (id) => set({ currentConversationId: id }),
  setConversation: (conversation) => {
    set({
      conversation,
      currentConversationId: conversation?.id ?? null,
      messages: conversation?.messages ?? [],
    });
  },
  addConversation: (conversation) =>
    set((state) => ({
      conversations: [conversation, ...state.conversations.filter((c) => c.id !== conversation.id)],
    })),
  removeConversation: (id) =>
    set((state) => ({
      conversations: state.conversations.filter((c) => c.id !== id),
      currentConversationId: state.currentConversationId === id ? null : state.currentConversationId,
      conversation: state.conversation?.id === id ? null : state.conversation,
      messages: state.conversation?.id === id ? [] : state.messages,
    })),
  updateConversationTitle: (id, title) =>
    set((state) => ({
      conversations: state.conversations.map((c) => (c.id === id ? { ...c, title } : c)),
      conversation: state.conversation?.id === id ? { ...state.conversation, title } : state.conversation,
    })),
  setConversationArchived: (id, archived) =>
    set((state) => ({
      conversations: state.conversations.map((c) => (c.id === id ? { ...c, archived } : c)),
      conversation: state.conversation?.id === id ? { ...state.conversation, archived } : state.conversation,
    })),
  setLoadingConversations: (loading) => set({ isLoadingConversations: loading }),
  setAgents: (agents) => set({ agents }),
  setCurrentAgent: (id) => set({ currentAgentId: id }),
  setLoadingAgents: (loading) => set({ isLoadingAgents: loading }),
  setMode: (mode) => set({ mode }),
  addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),
  setMessages: (messages) => set({ messages }),
  updateMessage: (id, patch) =>
    set((state) => ({
      messages: state.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    })),
  setStreamingState: (streaming) => set({ isStreaming: streaming }),
  setActiveStream: (stream) => set({ activeStream: stream }),
  setStreamAbort: (abort) => set({ streamAbort: abort }),
  updateStreamingContent: (text) =>
    set((state) => {
      if (!state.messages.length) return state;
      const last = state.messages[state.messages.length - 1];
      if (last.role !== 'assistant') return state;
      return { messages: [...state.messages.slice(0, -1), { ...last, content: text }] };
    }),
  setMessageSources: (messageId, sources) =>
    set((state) => ({ messageSources: { ...state.messageSources, [messageId]: sources } })),
  clearMessageSources: (messageId) =>
    set((state) => {
      const next = { ...state.messageSources };
      delete next[messageId];
      return { messageSources: next };
    }),
  setToolState: (toolId, toolState) =>
    set((current) => ({ toolStates: { ...current.toolStates, [toolId]: toolState } })),
  removeToolState: (toolId) =>
    set((state) => {
      const next = { ...state.toolStates };
      delete next[toolId];
      return { toolStates: next };
    }),
  setPendingTools: (tools) => set({ pendingTools: tools }),
  addPendingTool: (tool) =>
    set((state) => ({
      pendingTools: [...state.pendingTools.filter((t) => t.token !== tool.token), tool],
    })),
  removePendingTool: (token) =>
    set((state) => ({ pendingTools: state.pendingTools.filter((t) => t.token !== token) })),
  setComposerBusy: (busy) => set({ composerBusy: busy }),
  setDraftAttachments: (attachments) => set({ draftAttachments: attachments }),
  addDraftAttachment: (attachment) =>
    set((state) => ({ draftAttachments: [...state.draftAttachments, attachment] })),
  removeDraftAttachment: (index) =>
    set((state) => ({ draftAttachments: state.draftAttachments.filter((_, i) => i !== index) })),
  clearDraftAttachments: () => set({ draftAttachments: [] }),
  setChatError: (error) => set({ chatError: error }),
  setGuestRemaining: (remaining) => set({ guestRemaining: remaining }),
  setFeedback: (messageId, rating) =>
    set((state) => ({ feedbackByMessage: { ...state.feedbackByMessage, [messageId]: rating } })),
  reset: () => set(initialState),
}));