// Chat-specific types
import type { Message, ToolCall, Source, Conversation, Agent } from './api';

export interface ToolState {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  status: 'pending' | 'submitted' | 'running' | 'done' | 'denied' | 'error';
  token?: string;
  result?: unknown;
  error?: string;
}

export interface StreamingState {
  assistantEl: HTMLElement | null;
  userEl: HTMLElement | null;
  streamKey: string;
  acc: string;
  firstDelta: boolean;
}

export interface ChatState {
  // Current conversation
  currentConversationId: string | null;
  conversation: Conversation | null;
  conversations: Conversation[];
  
  // Agents
  agents: Agent[];
  currentAgentId: string | null;
  
  // Messages
  messages: Message[];
  messageSources: Record<string, Source[]>;
  toolStates: Record<string, ToolState>;
  pendingTools: PendingTool[];
  
  // Streaming
  activeStream: StreamingState | null;
  streamAbort: AbortController | null;
  isStreaming: boolean;
  
  // UI State
  composerBusy: boolean;
  draftAttachments: Attachment[];
  chatError: string | null;
  showGuestLimit: boolean;
  guestRemaining: number;
  
  // Approvals
  pendingApprovals: PendingTool[];
}

export interface PendingTool {
  token: string;
  agentId: string;
  conversationId: string;
  toolCall: ToolCall;
  createdAt: string;
}

export interface Attachment {
  name: string;
  text: string;
  error?: string;
  size: number;
  type: string;
}

export type AgentMode = 'ask' | 'build' | 'plan';

export interface AgentModeConfig {
  mode: AgentMode;
  label: string;
  description: string;
  icon: string;
  allowedTools: string[];
}

export const AGENT_MODES: Record<AgentMode, AgentModeConfig> = {
  ask: {
    mode: 'ask',
    label: 'Ask',
    description: 'Answer questions, analyze documents, generate code snippets',
    icon: '💬',
    allowedTools: ['search_files', 'read_file', 'list_files'],
  },
  build: {
    mode: 'build',
    label: 'Build',
    description: 'Full file/terminal access with approval for iterative development',
    icon: '🔨',
    allowedTools: ['list_files', 'read_file', 'search_files', 'write_file', 'edit_file', 'delete_file', 'run_command', 'git_status', 'git_diff', 'git_log'],
  },
  plan: {
    mode: 'plan',
    label: 'Plan',
    description: 'Create execution plans without executing, present for approval',
    icon: '📋',
    allowedTools: ['list_files', 'read_file', 'search_files'],
  },
};

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  requiresApproval: boolean;
  category: 'file' | 'terminal' | 'browser' | 'search' | 'git';
}

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  // File Tools
  {
    name: 'list_files',
    description: 'List files and directories in the workspace',
    parameters: { type: 'object', properties: { path: { type: 'string', default: '.' } } },
    requiresApproval: false,
    category: 'file',
  },
  {
    name: 'read_file',
    description: 'Read a file from the workspace',
    parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] },
    requiresApproval: false,
    category: 'file',
  },
  {
    name: 'search_files',
    description: 'Search for text in workspace files',
    parameters: { type: 'object', properties: { query: { type: 'string' }, path: { type: 'string' } }, required: ['query'] },
    requiresApproval: false,
    category: 'file',
  },
  {
    name: 'write_file',
    description: 'Create or overwrite a file',
    parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] },
    requiresApproval: true,
    category: 'file',
  },
  {
    name: 'edit_file',
    description: 'Replace a specific block of text in a file',
    parameters: { type: 'object', properties: { path: { type: 'string' }, oldText: { type: 'string' }, newText: { type: 'string' } }, required: ['path', 'oldText', 'newText'] },
    requiresApproval: true,
    category: 'file',
  },
  {
    name: 'delete_file',
    description: 'Delete a file with confirmation',
    parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] },
    requiresApproval: true,
    category: 'file',
  },
  // Terminal Tools
  {
    name: 'run_command',
    description: 'Run a command in the terminal',
    parameters: { type: 'object', properties: { command: { type: 'string' }, args: { type: 'array', items: { type: 'string' } }, cwd: { type: 'string' }, timeout: { type: 'number' } }, required: ['command'] },
    requiresApproval: true,
    category: 'terminal',
  },
  {
    name: 'run_shell',
    description: 'Run a shell command with full shell access',
    parameters: { type: 'object', properties: { command: { type: 'string' }, cwd: { type: 'string' }, timeout: { type: 'number' } }, required: ['command'] },
    requiresApproval: true,
    category: 'terminal',
  },
  // Git Tools
  {
    name: 'git_status',
    description: 'Show git working tree status',
    parameters: { type: 'object', properties: {} },
    requiresApproval: false,
    category: 'git',
  },
  {
    name: 'git_diff',
    description: 'Show git diff',
    parameters: { type: 'object', properties: { path: { type: 'string' }, staged: { type: 'boolean' } } },
    requiresApproval: false,
    category: 'git',
  },
  {
    name: 'git_log',
    description: 'Show recent git commits',
    parameters: { type: 'object', properties: { limit: { type: 'number', default: 10 } } },
    requiresApproval: false,
    category: 'git',
  },
  // Browser Tools
  {
    name: 'browser_navigate',
    description: 'Navigate to a URL',
    parameters: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
    requiresApproval: true,
    category: 'browser',
  },
  {
    name: 'browser_extract',
    description: 'Extract content from current page',
    parameters: { type: 'object', properties: { selector: { type: 'string' } } },
    requiresApproval: false,
    category: 'browser',
  },
  {
    name: 'browser_screenshot',
    description: 'Take a screenshot of the current page',
    parameters: { type: 'object', properties: {} },
    requiresApproval: false,
    category: 'browser',
  },
  // Search Tools
  {
    name: 'web_search',
    description: 'Search the web',
    parameters: { type: 'object', properties: { query: { type: 'string' }, numResults: { type: 'number', default: 10 } }, required: ['query'] },
    requiresApproval: false,
    category: 'search',
  },
  {
    name: 'web_fetch',
    description: 'Fetch and extract content from a URL',
    parameters: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
    requiresApproval: false,
    category: 'search',
  },
];