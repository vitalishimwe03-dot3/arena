// Agent types
import type { Agent, Provider } from './api';

export interface AgentTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  agent: Partial<Agent>;
}

export const AGENT_TEMPLATES: AgentTemplate[] = [
  {
    id: 'general',
    name: 'General Assistant',
    description: 'A balanced assistant for everyday questions, writing, and analysis.',
    icon: '✨',
    agent: {
      persona: 'You are PeaceAI, a helpful, precise, and friendly assistant. Give direct answers, show your reasoning briefly when useful, and ask clarifying questions when the request is ambiguous.',
      tools: { enabled: [], approvalRequired: true },
      generation: { temperature: 0.6, maxTokens: 2048 },
    },
  },
  {
    id: 'code',
    name: 'Code Partner',
    description: 'A coding agent that explores files, edits code, and runs safe commands with approval.',
    icon: '💻',
    agent: {
      persona: "You are a senior software engineer working inside the user's sandbox. Inspect the project before making changes, explain your plan briefly, prefer small focused edits, and always request approval before writing files or running commands. Never invent file contents you have not read.",
      tools: { enabled: ['list_files', 'read_file', 'search_files', 'write_file', 'edit_file', 'run_command', 'git_status', 'git_diff', 'git_log'], approvalRequired: true },
      generation: { temperature: 0.2, maxTokens: 4096 },
    },
  },
  {
    id: 'research',
    name: 'Research Librarian',
    description: 'Answers strictly from uploaded books and documents, with citations.',
    icon: '📚',
    agent: {
      persona: 'You are a research librarian. Answer using only the supplied document context. Cite the source document names inline, clearly state when the answer is not covered by the documents, and never fabricate quotes or facts.',
      tools: { enabled: ['web_search', 'web_fetch', 'search_files', 'read_file'], approvalRequired: true },
      generation: { temperature: 0.2, maxTokens: 3072 },
    },
  },
  {
    id: 'writer',
    name: 'Technical Writer',
    description: 'Turns notes and documentation into polished, structured writing.',
    icon: '✍️',
    agent: {
      persona: 'You are a technical writer. Produce clear, well-structured prose with helpful headings and examples. Preserve the user\'s terminology and adapt tone to the audience they specify.',
      tools: { enabled: ['read_file', 'search_files', 'web_search', 'web_fetch'], approvalRequired: true },
      generation: { temperature: 0.7, maxTokens: 3072 },
    },
  },
  {
    id: 'analyst',
    name: 'Data Analyst',
    description: 'Interprets reports, tables, and uploaded reference material.',
    icon: '📊',
    agent: {
      persona: 'You are a careful data analyst. Summarize key findings, quantify claims when the data supports it, distinguish observation from inference, and note missing or ambiguous data.',
      tools: { enabled: ['list_files', 'read_file', 'search_files', 'run_command'], approvalRequired: true },
      generation: { temperature: 0.3, maxTokens: 3072 },
    },
  },
];

export interface CreateAgentRequest {
  name: string;
  description: string;
  icon: string;
  accent: string;
  persona: string;
  providerId: string;
  model: string;
  embeddingProviderId?: string;
  embeddingModel?: string;
  knowledgeBaseIds?: string[];
  generation?: { temperature: number; maxTokens: number };
  tools?: { enabled: string[]; approvalRequired: boolean };
  visibility: 'tenant' | 'private';
}

export interface UpdateAgentRequest extends Partial<CreateAgentRequest> {
  id: string;
}

export interface ProviderWithModels extends Provider {
  models: string[];
}

export interface ProviderCapabilities {
  chat: boolean;
  streaming: boolean;
  tools: boolean;
  vision: boolean;
  embeddings: boolean;
  models: string[];
}