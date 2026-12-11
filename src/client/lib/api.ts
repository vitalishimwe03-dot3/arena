// API Client
const API_BASE = '/api';

class ApiError extends Error {
  constructor(public status: number, message: string, public code: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE}${path}`;
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include', // Include cookies for auth
  });

  const contentType = response.headers.get('content-type');
  const isJson = contentType?.includes('application/json');
  const data = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    const message = isJson && data?.error?.message 
      ? data.error.message 
      : typeof data === 'string' 
        ? data 
        : `HTTP ${response.status}`;
    const code = isJson && data?.error?.code ? data.error.code : 'error';
    throw new ApiError(response.status, message, code);
  }

  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  
  post: <T>(path: string, body: unknown) => request<T>(path, {
    method: 'POST',
    body: JSON.stringify(body),
  }),
  
  put: <T>(path: string, body: unknown) => request<T>(path, {
    method: 'PUT',
    body: JSON.stringify(body),
  }),
  
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  
  // Streaming chat
  stream: async (
    path: string,
    body: unknown,
    handlers: {
      onMeta?: (data: unknown) => void;
      onDelta?: (data: { text: string }) => void;
      onSources?: (data: { sources: unknown[] }) => void;
      onTool?: (data: unknown) => void;
      onDone?: (data: unknown) => void;
      onError?: (data: { message: string; code: string }) => void;
      onGuest?: (data: { remaining: number }) => void;
    },
    signal?: AbortSignal
  ) => {
    const response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'include',
      signal,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Stream failed' }));
      throw new ApiError(response.status, error.error?.message || 'Stream failed', error.error?.code || 'error');
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        
        let index;
        while ((index = buffer.indexOf('\n\n')) !== -1) {
          const raw = buffer.slice(0, index);
          buffer = buffer.slice(index + 2);
          
          const event = parseSSEEvent(raw);
          if (event) {
            switch (event.event) {
              case 'meta':
                handlers.onMeta?.(event.data);
                break;
              case 'delta':
                handlers.onDelta?.(event.data as { text: string });
                break;
              case 'sources':
                handlers.onSources?.(event.data as { sources: unknown[] });
                break;
              case 'tool':
                handlers.onTool?.(event.data);
                break;
              case 'done':
                handlers.onDone?.(event.data);
                break;
              case 'error':
                handlers.onError?.(event.data as { message: string; code: string });
                break;
              case 'guest':
                handlers.onGuest?.(event.data as { remaining: number });
                break;
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  },

  // Form data upload
  upload: async <T>(path: string, formData: FormData): Promise<T> => {
    const response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      body: formData,
      credentials: 'include',
    });

    const data = await response.json();
    if (!response.ok) {
      throw new ApiError(response.status, data.error?.message || 'Upload failed', data.error?.code || 'error');
    }
    return data;
  },
};

function parseSSEEvent(raw: string): { event: string; data: unknown } | null {
  const event = { event: 'message', data: '' };
  
  for (const line of raw.split('\n')) {
    if (line.startsWith('event:')) {
      event.event = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      event.data += line.slice(5).trim();
    }
  }
  
  if (!event.data) return null;
  
  try {
    return { event: event.event, data: JSON.parse(event.data) };
  } catch {
    return { event: event.event, data: event.data };
  }
}

export { ApiError };

// Convenience methods
export const authApi = {
  register: (data: { email: string; password: string; name: string; tenantName: string }) =>
    api.post('/auth/register', data),
  
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  
  logout: () => api.post('/auth/logout', {}),
  
  me: () => api.get('/auth/me'),
  
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.post('/auth/change-password', data),
  
  forgotPassword: (email: string) => api.post('/auth/forgot-password', { email }),
  
  resetPassword: (token: string, password: string) =>
    api.post('/auth/reset-password', { token, password }),
  
  updateTheme: (theme: { mode: 'dark' | 'light'; accent?: string }) =>
    api.put('/auth/me/theme', { theme }),
  
  oauthProviders: () => api.get('/auth/oauth/providers'),
  
  oauthStart: (provider: string, tenant?: string) => {
    const params = tenant ? `?tenant=${encodeURIComponent(tenant)}` : '';
    return api.get(`/auth/oauth/${provider}${params}`);
  },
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
  
  deleteConversation: (id: string) =>
    api.delete(`/conversations/${encodeURIComponent(id)}`),
  
  sendMessage: (data: import('../types/api').ChatRequest) =>
    api.post<import('../types/api').ChatResponse>('/chat', data),
  
  streamMessage: (
    data: import('../types/api').ChatRequest,
    handlers: Parameters<typeof api.stream>[1],
    signal?: AbortSignal
  ) => api.stream('/chat/stream', data, handlers, signal),
  
  uploadAttachments: (files: File[]) => {
    const form = new FormData();
    files.forEach(file => form.append('files', file));
    return api.upload<{ attachments: import('../types/api').Attachment[] }>('/chat/attachments', form);
  },
};

export const agentsApi = {
  list: () => api.get<{ agents: import('../types/api').Agent[] }>('/agents'),
  get: (id: string) => api.get<{ agent: import('../types/api').Agent }>(`/agents/${encodeURIComponent(id)}`),
  
  // Admin
  adminList: () => api.get<{ agents: import('../types/api').Agent[] }>('/admin/agents'),
  adminCreate: (data: import('../types/agent').CreateAgentRequest) =>
    api.post<{ agent: import('../types/api').Agent }>('/admin/agents', data),
  adminUpdate: (id: string, data: import('../types/agent').UpdateAgentRequest) =>
    api.put<{ agent: import('../types/api').Agent }>(`/admin/agents/${encodeURIComponent(id)}`, data),
  adminDelete: (id: string) => api.delete(`/admin/agents/${encodeURIComponent(id)}`),
};

export const toolsApi = {
  pending: () => api.get<{ pending: import('../types/chat').PendingTool[] }>('/tools/pending'),
  approve: (token: string, action: 'approve' | 'deny') =>
    api.post('/tools/approve', { token, action }),
  
  // Sandbox files
  uploadFiles: (agentId: string, files: File[], path?: string) => {
    const form = new FormData();
    files.forEach(file => form.append('files', file));
    if (path) form.append('path', path);
    return api.upload<{ files: { name: string; size: number }[] }>(`/tools/${encodeURIComponent(agentId)}/files`, form);
  },
  
  listFiles: (agentId: string, path?: string) => {
    const params = path ? `?path=${encodeURIComponent(path)}` : '';
    return api.get<{ cwd: string; path: string; entries: { name: string; type: 'dir' | 'file'; size: number }[] }>(`/tools/${encodeURIComponent(agentId)}/files${params}`);
  },
};

export const adminApi = {
  overview: () => api.get('/admin/overview'),
  providers: () => api.get<{ providers: import('../types/api').Provider[] }>('/admin/providers'),
  createProvider: (data: {
    name: string;
    kind: 'openai' | 'anthropic' | 'ollama' | 'local' | 'gemini';
    baseUrl?: string;
    apiKey?: string;
    model?: string;
    enabled?: boolean;
  }) => api.post('/admin/providers', data),
  updateProvider: (id: string, data: Partial<{
    name: string;
    baseUrl: string;
    apiKey: string;
    model: string;
    enabled: boolean;
  }>) => api.put(`/admin/providers/${encodeURIComponent(id)}`, data),
  deleteProvider: (id: string) => api.delete(`/admin/providers/${encodeURIComponent(id)}`),
  testProvider: (id: string) => api.post(`/admin/providers/${encodeURIComponent(id)}/test`, {}),
  
  knowledgeBases: () => api.get<{ knowledgeBases: import('../types/api').KnowledgeBase[] }>('/admin/knowledge-bases'),
  createKnowledgeBase: (data: {
    name: string;
    description?: string;
    embeddingProviderId: string;
    embeddingModel: string;
  }) => api.post('/admin/knowledge-bases', data),
  deleteKnowledgeBase: (id: string) => api.delete(`/admin/knowledge-bases/${encodeURIComponent(id)}`),
  uploadDocuments: (kbId: string, files: File[]) => {
    const form = new FormData();
    files.forEach(file => form.append('files', file));
    return api.upload<{ documents: import('../types/api').Document[] }>(`/admin/knowledge-bases/${encodeURIComponent(kbId)}/documents`, form);
  },
  
  users: () => api.get<{ users: import('../types/api').User[] }>('/admin/users'),
  createUser: (data: { email: string; password: string; name: string; role: 'admin' | 'member' }) =>
    api.post('/admin/users', data),
  updateUser: (id: string, data: { name?: string; role?: 'admin' | 'member'; active?: boolean }) =>
    api.put(`/admin/users/${encodeURIComponent(id)}`, data),
  deleteUser: (id: string) => api.delete(`/admin/users/${encodeURIComponent(id)}`),
  
  branding: (data: { appName: string; tagline?: string; accent?: string; logoText?: string }) =>
    api.put('/admin/branding', { branding: data }),
  
  guestAccess: (data: { enabled: boolean; basis: 'messages' | 'sessions'; limit: number; agentId?: string }) =>
    api.put('/admin/guest-access', data),
  
  platform: () => api.get('/admin/platform'),
  updatePlatform: (data: { guestTenantId?: string; maintenanceMode?: boolean }) =>
    api.put('/admin/platform', data),
};

export const meApi = {
  insights: () => api.get('/me/insights'),
  usage: () => api.get('/me/usage'),
  feedback: (data: { rating: number; comment?: string; conversationId?: string }) =>
    api.post('/me/feedback', data),
};

export const healthApi = {
  check: () => api.get<import('../types/api').HealthCheck>('/health'),
};