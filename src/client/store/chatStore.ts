// Chat Store - Conversation state, messages, tool states
import { create } from 'zustand';
import type { Conversation, Message, Source, Agent } from '../types/api';
import type { ToolState, PendingTool, Attachment, AgentMode, StreamingState } from '../types/chat';

interface ChatState {
  // Conversations
  conversations: Conversation[];
  currentConversationId: string | null;
  conversation: Conversation | null;
  isLoadingConversations: boolean;
  
  // Agents
  agents: Agent[];
  currentAgentId: string | null;
  isLoadingAgents: boolean;
  
  // Mode
  mode: AgentMode;
  
  // Messages & streaming
  messages: Message[];
  messageSources: Record<string, Source[]>;
  toolStates: Record<string, ToolState>;
  pendingTools: PendingTool[];
  activeStream: StreamingState | null;
  streamAbort: AbortController | null;
  isStreaming: boolean;
  
  // Composer
  composerBusy: boolean;
  draftAttachments: Attachment[];
  chatError: string | null;
  
  // Guest
  guestRemaining: number | null;
  
  // Actions - Conversations
  setConversations: (conversations: Conversation[]) => void;
  setCurrentConversation: (id: string | null) => void;
  setConversation: (conversation: Conversation | null) => void;
  addConversation: (conversation: Conversation) => void;
  removeConversation: (id: string) => void;
  updateConversationTitle: (id: string, title: string) => void;
  setLoadingConversations: (loading: boolean) => void;
  
  // Actions - Agents
  setAgents: (agents: Agent[]) => void;
  setCurrentAgent: (id: string | null) => void;
  setLoadingAgents: (loading: boolean) => void;
  
  // Actions - Mode
  setMode: (mode: AgentMode) => void;
  
  // Actions - Messages & streaming
  addMessage: (message: Message) => void;
  setMessages: (messages: Message[]) => void;
  setStreamingState: (streaming: boolean) => void;
  setActiveStream: (stream: StreamingState | null) => void;
  setStreamAbort: (abort: AbortController | null) => void;
  updateStreamingContent: (text: string) => void;
  setMessageSources: (messageId: string, sources: Source[]) => void;
  clearMessageSources: (messageId: string) => void;
  
  // Actions - Tool states
  setToolState: (toolId: string, state: ToolState) => void;
  removeToolState: (toolId: string) => void;
  setPendingTools: (tools: PendingTool[]) => void;
  addPendingTool: (tool: PendingTool) => void;
  removePendingTool: (token: string) => void;
  
  // Actions - Composer
  setComposerBusy: (busy: boolean) => void;
  setDraftAttachments: (attachments: Attachment[]) => void;
  addDraftAttachment: (attachment: Attachment) => void;
  removeDraftAttachment: (index: number) => void;
  clearDraftAttachments: () => void;
  setChatError: (error: string | null) => void;
  
  // Actions - Guest
  setGuestRemaining: (remaining: number) => void;
  
  // Reset
  reset: () => void;
}

const initialState = {
  conversations: [],
  currentConversationId: null,
  conversation: null,
  isLoadingConversations: false,
  agents: [],
  currentAgentId: null,
  isLoadingAgents: false,
  mode: 'ask' as AgentMode,
  messages: [],
  messageSources: {},
  toolStates: {},
  pendingTools: [],
  activeStream: null,
  streamAbort: null,
  isStreaming: false,
  composerBusy: false,
  draftAttachments: [],
  chatError: null,
  guestRemaining: null,
};

export const useChatStore = create<ChatState>((set) => ({
  ...initialState,
  
  setConversations: (conversations) => set({ conversations }),
  setCurrentConversation: (id) => set({ currentConversationId: id }),
  setConversation: (conversation) => {
    set({ conversation });
    if (conversation) {
      set({ currentConversationId: conversation.id });
    }
  },
  addConversation: (conversation) => set((state) => ({
    conversations: [conversation, ...state.conversations.filter(c => c.id !== conversation.id)],
  })),
  removeConversation: (id) => set((state) => ({
    conversations: state.conversations.filter(c => c.id !== id),
    currentConversationId: state.currentConversationId === id ? null : state.currentConversationId,
    conversation: state.conversation?.id === id ? null : state.conversation,
  })),
  updateConversationTitle: (id, title) => set((state) => ({
    conversations: state.conversations.map(c => c.id === id ? { ...c, title } : c),
    conversation: state.conversation?.id === id ? { ...state.conversation, title } : state.conversation,
  })),
  setLoadingConversations: (loading) => set({ isLoadingConversations: loading }),
  
  setAgents: (agents) => set({ agents }),
  setCurrentAgent: (id) => set({ currentAgentId: id }),
  setLoadingAgents: (loading) => set({ isLoadingAgents: loading }),
  
  setMode: (mode) => set({ mode }),
  
  addMessage: (message) => set((state) => ({
    messages: [...state.messages, message],
  })),
  setMessages: (messages) => set({ messages }),
  setStreamingState: (streaming) => set({ isStreaming: streaming }),
  setActiveStream: (stream) => set({ activeStream: stream }),
  setStreamAbort: (abort) => set({ streamAbort: abort }),
  updateStreamingContent: (text) => set((state) => {
    if (!state.messages.length) return state;
    const last = state.messages[state.messages.length - 1];
    if (last.role === 'assistant') {
      return {
        messages: [...state.messages.slice(0, -1), { ...last, content: text }],
      };
    }
    return state;
  }),
  setMessageSources: (messageId, sources) => set((state) => ({
    messageSources: { ...state.messageSources, [messageId]: sources },
  })),
  clearMessageSources: (messageId) => set((state) => {
    const { [messageId]: _, ...rest } = state.messageSources;
    return { messageSources: rest };
  }),
  
  setToolState: (toolId, state) => set((current) => ({
    toolStates: { ...current.toolStates, [toolId]: state },
  })),
  removeToolState: (toolId) => set((state) => {
    const { [toolId]: _, ...rest } = state.toolStates;
    return { toolStates: rest };
  }),
  setPendingTools: (tools) => set({ pendingTools: tools }),
  addPendingTool: (tool) => set((state) => ({
    pendingTools: [...state.pendingTools.filter(t => t.token !== tool.token), tool],
  })),
  removePendingTool: (token) => set((state) => ({
    pendingTools: state.pendingTools.filter(t => t.token !== token),
  })),
  
  setComposerBusy: (busy) => set({ composerBusy: busy }),
  setDraftAttachments: (attachments) => set({ draftAttachments: attachments }),
  addDraftAttachment: (attachment) => set((state) => ({
    draftAttachments: [...state.draftAttachments, attachment],
  })),
  removeDraftAttachment: (index) => set((state) => ({
    draftAttachments: state.draftAttachments.filter((_, i) => i !== index),
  })),
  clearDraftAttachments: () => set({ draftAttachments: [] }),
  setChatError: (error) => set({ chatError: error }),
  
  setGuestRemaining: (remaining) => set({ guestRemaining: remaining }),
  
  reset: () => set(initialState),
}));