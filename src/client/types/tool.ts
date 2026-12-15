// Tool types — mirrors the sandbox tools the backend actually implements
// (list_files, read_file, search_files, write_file, edit_file, run_command).
export type PermissionLevel = 'ask' | 'allow' | 'deny';

export interface ToolPermission {
  toolName: string;
  level: PermissionLevel;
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
}

export interface ApprovalResponse {
  token: string;
  action: 'approve' | 'deny';
}

export type ToolCategory = 'file' | 'terminal';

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
    description: 'Read, write, search, and manage files in the workspace sandbox',
    tools: ['list_files', 'read_file', 'search_files', 'write_file', 'edit_file'],
  },
  {
    category: 'terminal',
    label: 'Terminal',
    icon: '⌨️',
    description: 'Run allowlisted commands (ls, pwd, git, node, npm, cat) with approval',
    tools: ['run_command'],
  },
];

export const TOOL_LABELS: Record<string, string> = {
  list_files: 'List files',
  read_file: 'Read file',
  search_files: 'Search files',
  write_file: 'Write file',
  edit_file: 'Edit file',
  run_command: 'Run command',
};