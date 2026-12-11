// Tool types
export type PermissionLevel = 'ask' | 'allow' | 'deny';

export interface ToolPermission {
  toolName: string;
  level: PermissionLevel;
}

export interface PermissionConfig {
  tenantId: string;
  userId: string;
  permissions: ToolPermission[];
  defaultLevel: PermissionLevel;
}

export interface ToolExecutionContext {
  tenantId: string;
  userId: string;
  conversationId: string;
  agentId: string;
  mode: 'ask' | 'build' | 'plan';
}

export interface ToolResult {
  ok: boolean;
  output?: unknown;
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface ApprovalRequest {
  token: string;
  toolCall: {
    id: string;
    name: string;
    arguments: Record<string, unknown>;
  };
  conversationId: string;
  agentId: string;
  createdAt: string;
  expiresAt: string;
}

export interface ApprovalResponse {
  token: string;
  action: 'approve' | 'deny';
}

export interface ToolCallWithStatus {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  status: 'pending' | 'submitted' | 'running' | 'done' | 'denied' | 'error';
  token?: string;
  result?: unknown;
  error?: string;
  startedAt?: string;
  completedAt?: string;
}

export type ToolCategory = 'file' | 'terminal' | 'browser' | 'search' | 'git';

export interface ToolCategoryInfo {
  category: ToolCategory;
  label: string;
  icon: string;
  description: string;
  tools: string[];
}

export const TOOL_CATEGORIES: ToolCategoryInfo[] = [
  {
    category: 'file',
    label: 'File Operations',
    icon: '📁',
    description: 'Read, write, search, and manage files',
    tools: ['list_files', 'read_file', 'search_files', 'write_file', 'edit_file', 'delete_file'],
  },
  {
    category: 'terminal',
    label: 'Terminal',
    icon: '⌨️',
    description: 'Run commands and shell operations',
    tools: ['run_command', 'run_shell', 'install_dependencies'],
  },
  {
    category: 'git',
    label: 'Git',
    icon: '🌿',
    description: 'Version control operations',
    tools: ['git_status', 'git_diff', 'git_log', 'git_branch', 'git_commit'],
  },
  {
    category: 'browser',
    label: 'Browser',
    icon: '🌐',
    description: 'Web navigation and extraction',
    tools: ['browser_navigate', 'browser_click', 'browser_type', 'browser_extract', 'browser_screenshot', 'browser_console', 'browser_network'],
  },
  {
    category: 'search',
    label: 'Search',
    icon: '🔍',
    description: 'Web search and content fetching',
    tools: ['web_search', 'web_fetch', 'deep_research'],
  },
];