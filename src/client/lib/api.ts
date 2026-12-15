// API client — talks to the PeaceAi Express backend (cookie auth, SSE streaming).
const API_BASE = '/api';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${path}`;
  const hasBody = options.body !== undefined && options.body !== null;
  const headers: HeadersInit = {
    ...(hasBody && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  };
  const response = await fetch(url, { ...options, headers, credentials: 'include' });
  const contentType = response.headers.get('content-type') || '';
  const text = await response.text();
  let data: unknown = text;
  if (contentType.includes('application/json') && text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }
  if (!response.ok) {
    const err = (data as { error?: { message?: string; code?: string } })?.error;
    const message = err?.message || (typeof data === 'string' && data ? data : `HTTP ${response.status}`);
    throw new ApiError(response.status, message, err?.code || 'error');
  }
  return data as T;
}

export interface StreamHandlers {
  onMeta?: (data: { conversationId?: string; userMessageId?: string; assistantMessageId?: string }) => void;
  onDelta?: (data: { text: string }) => void;
  onSources?: (data: { sources: unknown[] }) => void;
  onTool?: (data: unknown) => void;
  onMessage?: (data: unknown) => void;
  onDone?: (data: unknown) => void;
  onError?: (data: { message: string; code?: string }) => void;
  onGuest?: (data: { remaining: number }) => void;
}

function parseSSEEvent(raw: string): { event: string; data: unknown } | null {
  const event = { event: 'message', data: '' };
  for (const line of raw.split('\n')) {
    if (line.startsWith('event:')) event.event = line.slice(6).trim();
    else if (line.startsWith('data:')) event.data += line.slice(5).trim();
  }
  if (!event.data) return null;
  try {
    return { event: event.event, data: JSON.parse(event.data) };
  } catch {
    return { event: event.event, data: event.data };
  }
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: body === undefined ? undefined : JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),

  stream: async (path: string, body: unknown, handlers: StreamHandlers, signal?: AbortSignal) => {
    const response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'include',
      signal,
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: { message: 'Stream failed' } }));
      throw new ApiError(response.status, error.error?.message || 'Stream failed', error.error?.code || 'error');
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true }).replace(/\r/g, '');
        let index: number;
        while ((index = buffer.indexOf('\n\n')) !== -1) {
          const raw = buffer.slice(0, index);
          buffer = buffer.slice(index + 2);
          const event = parseSSEEvent(raw);
          if (!event) continue;
          switch (event.event) {
            case 'meta': handlers.onMeta?.(event.data as never); break;
            case 'delta': handlers.onDelta?.(event.data as { text: string }); break;
            case 'sources': handlers.onSources?.(event.data as { sources: unknown[] }); break;
            case 'tool': handlers.onTool?.(event.data); break;
            case 'message': handlers.onMessage?.(event.data); break;
            case 'done': handlers.onDone?.(event.data); break;
            case 'error': handlers.onError?.(event.data as { message: string; code?: string }); break;
            case 'guest': handlers.onGuest?.(event.data as { remaining: number }); break;
            default: break;
          }
        }
      }
      if (buffer.trim()) {
        const event = parseSSEEvent(buffer);
        if (event?.event === 'delta') handlers.onDelta?.(event.data as { text: string });
      }
    } finally {
      reader.releaseLock();
    }
  },

  upload: async <T>(path: string, formData: FormData): Promise<T> => {
    const response = await fetch(`${API_BASE}${path}`, { method: 'POST', body: formData, credentials: 'include' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new ApiError(response.status, data.error?.message || 'Upload failed', data.error?.code || 'error');
    }
    return data as T;
  },
};

export { ApiError as ApiRequestError };

export const authApi = {
  register: (data: { email: string; password: string; name: string; tenantName: string }) =>
    api.post<{ user: import('../types/api').User; tenant: import('../types/api').Tenant }>('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post<{ user: import('../types/api').User; tenant: import('../types/api').Tenant }>('/auth/login', data),
  logout: () => api.post('/auth/logout', {}),
  me: () => api.get<{ user: import('../types/api').User; tenant: import('../types/api').Tenant }>('/auth/me'),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.post('/auth/change-password', data),
  forgotPassword: (email: string) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) =>
    api.post('/auth/reset-password', { token, password }),
  updateTheme: (theme: { mode: 'dark' | 'light'; accent?: string; density?: string; font?: string }) =>
    api.put('/auth/me/theme', { theme }),
  oauthProviders: () => api.get<{ providers: { id: string; name: string }[] }>('/auth/oauth/providers'),
  oauthStart: (provider: string) =>
    api.get<{ authUrl: string; provider: string }>(`/auth/oauth/${encodeURIComponent(provider)}`),
};

export const guestApi = {
  session: () => api.post('/guest/session', {}),
  me: () => api.get('/guest/me'),
};

export const chatApi = {
  conversations: (agentId?: string) => {
    const params = agentId ? `?agentId=${encodeURIComponent(agentId)}` : '';
    return api.get<{ conversations: import('../types/api').Conversation[] }>(`/conversations${params}`);
  },
  createConversation: (data: { agentId: string; title?: string }) =>
    api.post<{ conversation: import('../types/api').Conversation }>('/conversations', data),
  getConversation: (id: string) =>
    api.get<{ conversation: import('../types/api').Conversation }>(`/conversations/${encodeURIComponent(id)}`),
  renameConversation: (id: string, title: string) =>
    api.put<{ conversation: import('../types/api').Conversation }>(`/conversations/${encodeURIComponent(id)}`, { title }),
  setArchived: (id: string, archived: boolean) =>
    api.put<{ conversation: import('../types/api').Conversation }>(`/conversations/${encodeURIComponent(id)}/archive`, { archived }),
  deleteConversation: (id: string) => api.delete(`/conversations/${encodeURIComponent(id)}`),
  regenerate: (id: string) =>
    api.post<{ conversation: import('../types/api').Conversation; reply: string }>(
      `/conversations/${encodeURIComponent(id)}/regenerate`, {}),
  sendMessage: (data: import('../types/api').ChatRequest) =>
    api.post<import('../types/api').ChatResponse>('/chat', data),
  streamMessage: (data: import('../types/api').ChatRequest, handlers: StreamHandlers, signal?: AbortSignal) =>
    api.stream('/chat/stream', data, handlers, signal),
  uploadAttachments: (files: File[]) => {
    const form = new FormData();
    files.forEach((file) => form.append('files', file));
    return api.upload<{ attachments: import('../types/api').Attachment[] }>('/chat/attachments', form);
  },
};

export const agentsApi = {
  list: () => api.get<{ agents: import('../types/api').Agent[] }>('/agents'),
  get: (id: string) => api.get<{ agent: import('../types/api').Agent }>(`/agents/${encodeURIComponent(id)}`),
  adminList: () => api.get<{ agents: import('../types/api').Agent[] }>('/admin/agents'),
  adminCreate: (data: Record<string, unknown>) =>
    api.post<{ agent: import('../types/api').Agent }>('/admin/agents', data),
  adminUpdate: (id: string, data: Record<string, unknown>) =>
    api.put<{ agent: import('../types/api').Agent }>(`/admin/agents/${encodeURIComponent(id)}`, data),
  adminDelete: (id: string) => api.delete(`/admin/agents/${encodeURIComponent(id)}`),
};

export const toolsApi = {
  pending: () => api.get<{ pending: import('../types/chat').PendingTool[] }>('/tools/pending'),
  approve: (token: string, action: 'approve' | 'deny') =>
    api.post<{ ok?: boolean; result?: unknown; reply?: string; conversation?: import('../types/api').Conversation; pending: import('../types/chat').PendingTool[] }>(
      '/tools/approve', { token, action }),
  uploadFiles: (agentId: string, files: File[], path?: string) => {
    const form = new FormData();
    files.forEach((file) => form.append('files', file));
    if (path) form.append('path', path);
    return api.upload<{ files: { name: string; size: number }[] }>(`/tools/${encodeURIComponent(agentId)}/files`, form);
  },
  listFiles: (agentId: string, path?: string) => {
    const params = path ? `?path=${encodeURIComponent(path)}` : '';
    return api.get<{ cwd: string; path: string; entries: { name: string; type: 'dir' | 'file'; size: number }[] }>(
      `/tools/${encodeURIComponent(agentId)}/files${params}`);
  },
  downloadFile: (agentId: string, path: string) =>
    `/api/tools/${encodeURIComponent(agentId)}/files/download?path=${encodeURIComponent(path)}`,
};

export const adminApi = {
  overview: () => api.get('/admin/overview'),
  providers: () => api.get<{ providers: import('../types/api').Provider[] }>('/admin/providers'),
  createProvider: (data: Record<string, unknown>) => api.post('/admin/providers', data),
  updateProvider: (id: string, data: Record<string, unknown>) =>
    api.put(`/admin/providers/${encodeURIComponent(id)}`, data),
  deleteProvider: (id: string) => api.delete(`/admin/providers/${encodeURIComponent(id)}`),
  testProvider: (id: string) => api.post(`/admin/providers/${encodeURIComponent(id)}/test`, {}),
  revealKey: (id: string) => api.get<{ apiKey: string }>(`/admin/providers/${encodeURIComponent(id)}/key`),
  modelsCatalog: () => api.get<{ catalog: { providerId: string; providerName: string; kind: string; ok: boolean; error?: string; models: string[] }[] }>('/admin/models/catalog'),
  knowledgeBases: () => api.get<{ knowledgeBases: import('../types/api').KnowledgeBase[] }>('/admin/knowledge-bases'),
  createKnowledgeBase: (data: { name: string; description?: string; embeddingProviderId: string; embeddingModel: string }) =>
    api.post('/admin/knowledge-bases', data),
  deleteKnowledgeBase: (id: string) => api.delete(`/admin/knowledge-bases/${encodeURIComponent(id)}`),
  listDocuments: (kbId: string) =>
    api.get<{ documents: import('../types/api').Document[] }>(`/admin/knowledge-bases/${encodeURIComponent(kbId)}/documents`),
  uploadDocuments: (kbId: string, files: File[]) => {
    const form = new FormData();
    files.forEach((file) => form.append('files', file));
    return api.upload<{ documents: import('../types/api').Document[] }>(
      `/admin/knowledge-bases/${encodeURIComponent(kbId)}/documents`, form);
  },
  deleteDocument: (kbId: string, docId: string) =>
    api.delete(`/admin/knowledge-bases/${encodeURIComponent(kbId)}/documents/${encodeURIComponent(docId)}`),
  users: () => api.get<{ users: import('../types/api').User[] }>('/admin/users'),
  createUser: (data: { email: string; password: string; name: string; role: 'admin' | 'member' }) =>
    api.post('/admin/users', data),
  updateUser: (id: string, data: { name?: string; role?: 'admin' | 'member'; active?: boolean }) =>
    api.put(`/admin/users/${encodeURIComponent(id)}`, data),
  deleteUser: (id: string) => api.delete(`/admin/users/${encodeURIComponent(id)}`),
  branding: (data: { appName: string; tagline?: string; accent?: string; logoText?: string }) =>
    api.put('/admin/branding', { branding: data }),
  guestAccess: (data: { enabled: boolean; basis: 'messages' | 'sessions'; limit: number; agentId?: string | null }) =>
    api.put('/admin/guest-access', data),
  getGuestAccess: () => api.get('/admin/guest-access'),
  limits: (data: { monthlyTokens: number | null; monthlyCost: number | null }) =>
    api.put('/admin/limits', data),
  templates: () => api.get<{ templates: unknown[] }>('/admin/templates'),
  audit: () => api.get('/admin/audit'),
  feedbackSummary: () => api.get('/admin/feedback/summary'),
  platform: () => api.get('/admin/platform'),
  updatePlatform: (data: { guestTenantId?: string; maintenanceMode?: boolean }) =>
    api.put('/admin/platform', data),
};

export const meApi = {
  insights: () => api.get('/me/insights'),
  usage: () => api.get('/me/usage'),
  feedback: (data: { rating: number; messageId: string; conversationId: string; comment?: string }) =>
    api.post('/feedback', data),
};

export const shareApi = {
  info: (token: string) => api.get(`/share/${encodeURIComponent(token)}`),
  session: (token: string) => api.post(`/share/${encodeURIComponent(token)}/session`, {}),
  chat: (token: string, message: string) =>
    api.post(`/share/${encodeURIComponent(token)}/chat`, { message }),
  stream: (token: string, message: string, handlers: StreamHandlers, signal?: AbortSignal) =>
    api.stream(`/share/${encodeURIComponent(token)}/chat/stream`, { message }, handlers, signal),
  enable: (agentId: string, data: { limit: number; basis: string }) =>
    api.post(`/admin/agents/${encodeURIComponent(agentId)}/share`, data),
  disable: (agentId: string) => api.delete(`/admin/agents/${encodeURIComponent(agentId)}/share`),
};

export const healthApi = {
  check: () => api.get<import('../types/api').HealthCheck>('/health'),
};