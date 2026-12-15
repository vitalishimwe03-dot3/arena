// Chat-specific client types.
export interface ToolState {
  status: 'pending' | 'submitted' | 'running' | 'done' | 'denied' | 'error';
  token?: string;
  result?: unknown;
  toolCall?: { id: string; name: string; arguments: Record<string, unknown> };
}

export interface StreamingState {
  streamKey: string;
  acc: string;
  firstDelta: boolean;
}

export interface PendingTool {
  token: string;
  agentId?: string;
  conversationId: string;
  toolCall: { id: string; name: string; arguments: Record<string, unknown> };
}

export interface Attachment {
  name: string;
  text: string;
  error?: string;
}

export type AgentMode = 'ask' | 'build' | 'plan';

export interface AgentModeConfig {
  mode: AgentMode;
  label: string;
  description: string;
  allowedTools: string[];
}

export const AGENT_MODES: Record<AgentMode, AgentModeConfig> = {
  ask: {
    mode: 'ask',
    label: 'Ask',
    description: 'Answer, explain and write. No file or terminal tools.',
    allowedTools: [],
  },
  plan: {
    mode: 'plan',
    label: 'Plan',
    description: 'Read-only tools: inspect files and search the workspace.',
    allowedTools: ['list_files', 'read_file', 'search_files'],
  },
  build: {
    mode: 'build',
    label: 'Build',
    description: 'Full coding tools. Writes and commands need your approval.',
    allowedTools: ['list_files', 'read_file', 'search_files', 'write_file', 'edit_file', 'run_command'],
  },
};