// API Types — mirrors the JSON records stored by the PeaceAi backend.
export interface User {
  id: string;
  tenantId: string;
  email: string;
  name: string;
  role: 'admin' | 'member';
  isPlatformAdmin: boolean;
  active: boolean;
  theme: Theme;
  oauthProvider?: string;
  oauthPicture?: string;
  createdAt: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  branding: Branding;
  guestAccess: GuestAccess;
  limits?: { monthlyTokens?: number | null; monthlyCost?: number | null } | null;
  createdAt: string;
}

export interface Branding {
  appName: string;
  logoText: string;
  accent: string;
  tagline: string;
}

export interface GuestAccess {
  enabled: boolean;
  basis: 'messages' | 'sessions';
  limit: number;
  agentId: string | null;
}

export interface Theme {
  mode: 'dark' | 'light';
  accent?: string;
  density?: 'comfortable' | 'compact';
  font?: 'default' | 'serif' | 'mono' | 'rounded';
}

export interface Provider {
  id: string;
  tenantId: string;
  name: string;
  kind: 'openai' | 'anthropic' | 'ollama' | 'local' | 'gemini';
  baseUrl: string;
  model: string;
  enabled: boolean;
  hasApiKey: boolean;
  isBuiltIn?: boolean;
  createdAt: string;
}

export interface Agent {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  icon: string;
  accent: string;
  persona: string;
  providerId: string | null;
  model: string;
  summaryModel?: string;
  embeddingProviderId: string | null;
  embeddingModel: string;
  rerankProviderId?: string | null;
  rerankModel?: string;
  hydeProviderId?: string | null;
  hydeModel?: string;
  knowledgeBaseIds: string[];
  generation: GenerationConfig;
  tools: ToolsConfig;
  visibility: 'tenant' | 'private' | 'link';
  isGuestDefault: boolean;
  createdBy: string | null;
  createdAt: string;
  shareToken?: string | null;
  share?: { enabled?: boolean; limit?: number; basis?: string } | null;
}

export interface GenerationConfig {
  temperature: number;
  maxTokens: number;
  responseFormat?: Record<string, unknown> | null;
}

export interface ToolsConfig {
  enabled: string[];
  approvalRequired: boolean;
}

export interface Conversation {
  id: string;
  tenantId: string;
  userId: string | null;
  guestToken: string | null;
  agentId: string;
  title: string;
  messages: Message[];
  messageCount?: number;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'tool' | 'system';
  content: string;
  ts: string;
  toolCalls?: ToolCall[];
  toolCallId?: string;
  toolName?: string;
  sources?: Source[];
  toolResults?: ToolResult[];
  cached?: boolean;
  feedback?: number;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolResult {
  ok: boolean;
  output?: unknown;
  error?: string;
  [key: string]: unknown;
}

export interface Source {
  documentName: string;
  documentId: string | null;
  chunkIndex: number;
  section: string;
  score: number;
  modelScore?: number;
  preview: string;
  text: string;
}

export interface KnowledgeBase {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  embeddingProviderId: string | null;
  embeddingModel: string;
  documentCount: number;
  chunkCount: number;
  createdAt: string;
}

export interface Document {
  id: string;
  tenantId: string;
  knowledgeBaseId: string;
  name: string;
  mimeType?: string;
  size?: number;
  status: 'pending' | 'processing' | 'ready' | 'error';
  chunkCount: number;
  error?: string;
  createdAt: string;
}

export interface PendingApproval {
  token: string;
  agentId: string;
  conversationId: string;
  toolCall: ToolCall;
  createdAt: string;
}

export interface GuestSession {
  tenant: Tenant;
  guest: GuestInfo;
  agent: Agent;
  isGuest: true;
}

export interface GuestInfo {
  enabled: boolean;
  basis: 'messages' | 'sessions';
  limit: number;
  remaining: number;
}

export interface ChatRequest {
  agentId: string;
  message?: string;
  conversationId?: string;
  attachments?: Attachment[];
}

export interface Attachment {
  name: string;
  text: string;
  error?: string;
}

export interface ChatResponse {
  conversation: Conversation;
  reply: string;
  sources: Source[];
  pending: boolean;
  guest?: { remaining: number } | null;
}

export interface StreamEvent {
  event: 'meta' | 'delta' | 'sources' | 'tool' | 'done' | 'error' | 'guest';
  data: unknown;
}

export interface HealthCheck {
  ok: boolean;
  version: string;
  time: string;
  storage: string;
  sandbox: SandboxInfo;
  ocr: OcrAvailability;
}

export interface SandboxInfo {
  mode: 'bwrap' | 'host';
  isolated: boolean;
  required: boolean;
  resourceLimits: boolean;
}

export interface OcrAvailability {
  available: boolean;
  engine?: string;
}