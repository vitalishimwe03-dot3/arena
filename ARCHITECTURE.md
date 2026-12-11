# PeaceAI Architecture Specification

## Overview

PeaceAI is a multi-tenant AI workspace that combines:
- ChatGPT-inspired conversational interface
- OpenCode-style agent capabilities with file/terminal tools
- Real AI provider integration (OpenAI, Anthropic, Gemini, OpenAI-compatible, local)
- Secure sandboxed code execution
- Document analysis and RAG
- Web research capabilities

## Current Architecture Analysis

### Backend (Node.js + Express + SQLite)
- **Server**: `src/server.js` - Express app with routes for auth, chat, agents, tools, admin
- **Database**: SQLite with WAL mode (`src/lib/store.js`) - collections for tenants, users, agents, conversations, providers, etc.
- **AI Providers**: `src/lib/providers.js` - Unified interface for OpenAI, Anthropic, Ollama, local
- **Chat Logic**: `src/lib/chat.js` - Conversation management, streaming, tool calling, RAG
- **Tools**: `src/lib/tools.js` - File operations, command execution with approval system
- **Sandbox**: `src/lib/sandbox.js` - bubblewrap isolation for commands
- **Auth**: Cookie-based sessions with guest support
- **RAG**: `src/lib/rag.js` - Hybrid retrieval (lexical + semantic + reranking)

### Frontend (Vanilla JS + CSS)
- **Entry**: `src/public/js/app.js` - SPA with hash routing
- **Chat**: `src/public/js/chat.js` - Streaming UI, tool approvals, conversations
- **Styles**: `src/public/css/styles.css` - Dark/light theme, responsive layout

### Key Strengths
1. Working multi-tenant architecture with proper isolation
2. Provider abstraction supporting multiple AI backends
3. Tool system with approval workflow
4. Streaming responses via SSE
5. Local model fallback (no API key required)
6. RAG with hybrid retrieval
7. Guest chat without authentication
8. Comprehensive test suite (36 tests passing)

### Gaps to Address
1. **Frontend**: Vanilla JS → React + TypeScript + Vite for maintainability
2. **Agent System**: Basic tool calling → Full orchestrator with Ask/Build/Plan modes
3. **Tools**: Limited to file ops + basic commands → Full coding toolkit (git, npm, test, browser)
4. **Sandbox**: Basic bubblewrap → Proper container isolation for production
5. **UI**: Functional but not ChatGPT-polished → Professional responsive design
6. **Permissions**: Basic approval → Ask/Allow/Deny with granular controls
7. **Browser Tool**: Missing → Web research capability
8. **Document Processing**: Basic text extraction → Full PDF/DOCX/image support
9. **Web Search**: Missing → Research capabilities
10. **Deployment**: Render config needs hardening

---

## Target Architecture

### Frontend Stack
```
React 18 + TypeScript + Vite
├── Components (shadcn/ui inspired)
│   ├── Layout: Sidebar, Topbar, Main Area
│   ├── Chat: MessageList, MessageBubble, Composer
│   ├── Tools: ToolCallCard, ApprovalDialog
│   ├── Conversations: ConversationList, Search
│   └── Settings: Theme, Model, Permissions
├── State: Zustand or React Context
├── API: TanStack Query + custom SSE hook
├── Styling: CSS Variables + Tailwind-inspired utilities
└── Build: Vite + TypeScript + ESLint + Prettier
```

### Backend Stack (Enhanced)
```
Node.js 22 + Express 5 + SQLite
├── Core Modules
│   ├── Auth: Sessions, OAuth2, API keys
│   ├── Conversations: CRUD, search, branching
│   ├── Agents: Templates, modes (Ask/Build/Plan), orchestration
│   ├── Providers: OpenAI, Anthropic, Gemini, OpenAI-compat, Local
│   ├── Tools: File, Terminal, Browser, Search, Git
│   ├── Sandbox: Docker/bubblewrap with resource limits
│   ├── RAG: Embeddings, retrieval, reranking, HyDE
│   ├── Permissions: Ask/Allow/Deny per tool/operation
│   └── Usage: Token tracking, budgets, rate limits
├── API Layer
│   ├── REST: /api/auth, /api/chat, /api/agents, /api/tools
│   ├── SSE: /api/chat/stream for real-time responses
│   └── WebSocket: Optional for tool progress updates
└── Background Jobs
    ├── Conversation summarization
    ├── Semantic cache maintenance
    └── Usage aggregation
```

### Database Schema (Extended)
```sql
-- Existing: tenants, users, sessions, guests, providers, agents
-- Existing: conversations, messages, knowledgeBases, documents
-- Existing: pendingApprovals, audit, usage, apiKeys, workflows

-- New tables:
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  tenantId TEXT NOT NULL,
  userId TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  workspacePath TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE conversation_branches (
  id TEXT PRIMARY KEY,
  conversationId TEXT NOT NULL,
  parentMessageId TEXT NOT NULL,
  branchName TEXT,
  createdAt TEXT NOT NULL
);

CREATE TABLE memories (
  id TEXT PRIMARY KEY,
  tenantId TEXT NOT NULL,
  userId TEXT,
  conversationId TEXT,
  content TEXT NOT NULL,
  embedding TEXT,  -- JSON vector
  type TEXT NOT NULL,  -- 'fact' | 'preference' | 'instruction'
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE tool_permissions (
  id TEXT PRIMARY KEY,
  tenantId TEXT NOT NULL,
  userId TEXT NOT NULL,
  toolName TEXT NOT NULL,
  level TEXT NOT NULL,  -- 'ask' | 'allow' | 'deny'
  createdAt TEXT NOT NULL
);

CREATE TABLE browser_sessions (
  id TEXT PRIMARY KEY,
  tenantId TEXT NOT NULL,
  userId TEXT NOT NULL,
  status TEXT NOT NULL,  -- 'active' | 'closed'
  createdAt TEXT NOT NULL,
  closedAt TEXT
);
```

### Agent Orchestration

#### Modes
1. **Ask Mode**: Read-only, answers questions, analyzes documents, generates code snippets
2. **Build Mode**: Full file/terminal access with approval, iterative development
3. **Plan Mode**: Creates execution plans without executing, presents for approval

#### Orchestration Loop
```
User Message → Agent Orchestrator
  → Analyze intent & context
  → Select mode (explicit or inferred)
  → If tools needed:
      → Create execution plan
      → For each step:
          → Check permissions
          → If 'ask': Request approval via UI
          → If 'allow': Execute
          → If 'deny': Skip with explanation
          → Observe result
          → Decide next step
  → Stream response to user
  → Save conversation state
```

### Tool Definitions (Extended)

#### File Tools
- `list_files(path)` - Directory tree with sizes
- `read_file(path)` - Full file content with line numbers
- `write_file(path, content)` - Create/overwrite (approval)
- `edit_file(path, oldText, newText)` - Surgical edit (approval)
- `delete_file(path)` - Delete with confirmation (approval)
- `search_files(query, path)` - Content search with context
- `diff_files(path1, path2)` - Unified diff

#### Terminal Tools
- `run_command(command, args, cwd, timeout)` - Allowlisted commands (approval)
- `run_shell(command, cwd, timeout)` - Full shell in sandbox (approval, Build mode only)
- `install_dependencies(packageManager, packages)` - npm/yarn/pnpm (approval)

#### Browser Tools
- `browser_navigate(url)` - Open URL
- `browser_click(selector)` - Click element
- `browser_type(selector, text)` - Type in input
- `browser_extract(selector?)` - Get page content/markdown
- `browser_screenshot()` - Capture viewport
- `browser_console()` - Get console logs
- `browser_network()` - Get failed requests

#### Search Tools
- `web_search(query, numResults)` - Search via provider
- `web_fetch(url)` - Fetch and extract content
- `deep_research(query)` - Multi-step research with citations

#### Git Tools
- `git_status()` - Working tree status
- `git_diff(path?)` - Unstaged changes
- `git_log(limit)` - Recent commits
- `git_branch(action, name?)` - List/create/switch branches (approval)
- `git_commit(message, files?)` - Commit changes (approval)

---

## Implementation Phases

### Phase 1: Foundation (Week 1)
1. Set up React + TypeScript + Vite project structure
2. Create design system (colors, spacing, components)
3. Implement core layout: Sidebar, Topbar, Main Area
4. Build Chat interface: Messages, Composer, Streaming
5. Implement theme system (dark/light) with persistence

### Phase 2: AI Integration (Week 1-2)
1. Enhance provider abstraction (add Gemini, improve error handling)
2. Implement model selector in UI
3. Add streaming with proper error/retry UI
4. Conversation persistence and loading
5. Agent selection and configuration UI

### Phase 3: Agent System (Week 2-3)
1. Build orchestrator with Ask/Build/Plan modes
2. Implement file tools with approval UI
3. Implement terminal tool with sandbox
4. Add browser tool (Puppeteer/Playwright)
5. Implement permission system (Ask/Allow/Deny)

### Phase 4: Advanced Features (Week 3-4)
1. Document upload and analysis (PDF, DOCX, images)
2. Web search and deep research
3. Git integration
4. Conversation branching and memory
5. Projects/workspaces

### Phase 5: Polish & Deploy (Week 4)
1. Mobile responsiveness
2. Accessibility (WCAG AA)
3. Performance optimization
4. Render deployment config
5. Documentation and setup guide

---

## Security Considerations

1. **API Keys**: Never exposed to frontend, encrypted in DB
2. **Sandbox**: All code execution in isolated containers
3. **Path Traversal**: `resolveSafe()` on all file operations
4. **Command Injection**: Allowlisted commands only
5. **Prompt Injection**: System prompts separate from user input
6. **Tenant Isolation**: All queries scoped to tenantId
7. **Rate Limiting**: Per-tenant, per-user, per-endpoint
8. **CORS**: Restricted to configured origins
9. **Content Security Policy**: Strict headers
10. **Audit Logging**: All sensitive operations logged

---

## Environment Variables

```bash
# Server
PORT=3000
HOST=0.0.0.0
NODE_ENV=production

# Database
PEACEAI_DATA_DIR=/data
DATABASE_URL=sqlite:///data/peaceai.sqlite

# Sessions
SESSION_HOURS=168
COOKIE_SECURE=auto

# AI Providers (configured per-tenant in Admin)
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
GEMINI_API_KEY=
OLLAMA_BASE_URL=http://127.0.0.1:11434

# Sandbox
PEACEAI_SANDBOX=bwrap  # auto|bwrap|host
PEACEAI_TOOL_TIMEOUT_MS=30000
PEACEAI_TOOL_MAX_OUTPUT=500000

# Email (for password reset)
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=

# OAuth
OAUTH_GOOGLE_CLIENT_ID=
OAUTH_GOOGLE_CLIENT_SECRET=
OAUTH_GITHUB_CLIENT_ID=
OAUTH_GITHUB_CLIENT_SECRET=

# Frontend URL (for OAuth redirects)
PEACEAI_PUBLIC_URL=https://peaceai.example.com

# Render
RENDER_EXTERNAL_URL=https://peaceai.onrender.com
```

---

## Deployment (Render)

### Build Command
```bash
npm ci && npm run build
```

### Start Command
```bash
npm start
```

### Health Check
```
GET /api/health
```

### Persistent Disk
- Mount at `/data` for SQLite database and workspaces

### Environment Groups
- **Production**: All secrets, production URLs
- **Staging**: Test keys, staging URLs
- **Development**: Local keys, localhost URLs

---

## API Endpoints Summary

### Authentication
- `POST /api/auth/register` - Create account + workspace
- `POST /api/auth/login` - Sign in
- `POST /api/auth/logout` - Sign out
- `GET /api/auth/me` - Current session
- `POST /api/auth/forgot-password` - Request reset
- `POST /api/auth/reset-password` - Confirm reset
- `PUT /api/auth/me/theme` - Update theme
- `GET /api/auth/oauth/providers` - List OAuth providers
- `GET /api/auth/oauth/:provider` - Initiate OAuth
- `GET /api/auth/oauth/:provider/callback` - OAuth callback

### Guest
- `POST /api/guest/session` - Start guest session
- `GET /api/guest/me` - Guest info

### Chat
- `GET /api/conversations` - List conversations
- `POST /api/conversations` - Create conversation
- `GET /api/conversations/:id` - Get conversation
- `DELETE /api/conversations/:id` - Delete conversation
- `POST /api/chat` - Non-streaming chat
- `POST /api/chat/stream` - Streaming chat (SSE)
- `POST /api/chat/attachments` - Upload attachments

### Agents
- `GET /api/agents` - List agents
- `GET /api/agents/:id` - Get agent
- `POST /api/admin/agents` - Create agent (admin)
- `PUT /api/admin/agents/:id` - Update agent (admin)
- `DELETE /api/admin/agents/:id` - Delete agent (admin)

### Tools
- `GET /api/tools/pending` - Pending approvals
- `POST /api/tools/approve` - Approve/deny tool call
- `POST /api/tools/:agentId/files` - Upload to sandbox
- `GET /api/tools/:agentId/files` - List sandbox files

### Admin
- `GET /api/admin/overview` - Dashboard stats
- `GET /api/admin/providers` - List providers
- `POST /api/admin/providers` - Create provider
- `PUT /api/admin/providers/:id` - Update provider
- `POST /api/admin/providers/:id/test` - Test provider
- `GET /api/admin/knowledge-bases` - List KBs
- `POST /api/admin/knowledge-bases` - Create KB
- `POST /api/admin/knowledge-bases/:id/documents` - Upload docs
- `GET /api/admin/users` - List users
- `POST /api/admin/users` - Create user
- `PUT /api/admin/branding` - Update branding
- `PUT /api/admin/guest-access` - Configure guest limits

---

## Frontend Component Structure

```
src/
├── components/
│   ├── ui/                    # Base components
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Textarea.tsx
│   │   ├── Select.tsx
│   │   ├── Card.tsx
│   │   ├── Badge.tsx
│   │   ├── Avatar.tsx
│   │   ├── Dropdown.tsx
│   │   ├── Modal.tsx
│   │   ├── Tooltip.tsx
│   │   ├── Spinner.tsx
│   │   ├── ScrollArea.tsx
│   │   └── Separator.tsx
│   ├── layout/
│   │   ├── Sidebar.tsx
│   │   ├── Topbar.tsx
│   │   ├── MainArea.tsx
│   │   └── Shell.tsx
│   ├── chat/
│   │   ├── MessageList.tsx
│   │   ├── MessageBubble.tsx
│   │   ├── Composer.tsx
│   │   ├── ToolCallCard.tsx
│   │   ├── ApprovalDialog.tsx
│   │   ├── StreamingText.tsx
│   │   ├── CodeBlock.tsx
│   │   ├── SourcesPanel.tsx
│   │   └── WelcomeScreen.tsx
│   ├── conversations/
│   │   ├── ConversationList.tsx
│   │   ├── ConversationItem.tsx
│   │   ├── SearchBar.tsx
│   │   └── NewChatButton.tsx
│   ├── agents/
│   │   ├── AgentSelector.tsx
│   │   ├── AgentCard.tsx
│   │   └── ModeSelector.tsx  # Ask/Build/Plan
│   └── settings/
│       ├── ThemeToggle.tsx
│       ├── ModelSelector.tsx
│       └── PermissionsPanel.tsx
├── hooks/
│   ├── useAuth.ts
│   ├── useConversations.ts
│   ├── useChatStream.ts
│   ├── useTheme.ts
│   └── useToast.ts
├── lib/
│   ├── api.ts
│   ├── markdown.ts
│   ├── syntaxHighlight.ts
│   └── utils.ts
├── store/
│   ├── authStore.ts
│   ├── chatStore.ts
│   ├── uiStore.ts
│   └── index.ts
├── types/
│   ├── api.ts
│   ├── chat.ts
│   ├── agent.ts
│   └── tool.ts
├── pages/
│   ├── ChatPage.tsx
│   ├── SettingsPage.tsx
│   ├── AdminPage.tsx
│   ├── LoginPage.tsx
│   └── RegisterPage.tsx
├── App.tsx
├── main.tsx
└── index.css
```

---

## Success Criteria

### Functional
- [ ] New chat starts in < 500ms
- [ ] Streaming first token < 2s (local), < 3s (remote)
- [ ] Tool execution < 5s for file ops, < 30s for commands
- [ ] All 36 existing tests pass
- [ ] New integration tests for agent modes pass

### UX
- [ ] ChatGPT-parity: sidebar, composer, streaming, code blocks
- [ ] Dark/light theme with system preference detection
- [ ] Mobile responsive (< 640px works fully)
- [ ] Keyboard shortcuts (Cmd+K search, Cmd+N new chat)
- [ ] Accessible: ARIA labels, focus management, screen reader support

### Technical
- [ ] TypeScript strict mode, zero `any`
- [ ] ESLint + Prettier passing
- [ ] Bundle size < 500KB gzipped
- [ ] Lighthouse score > 90
- [ ] Zero critical vulnerabilities in dependencies

### Deployment
- [ ] Deploys to Render successfully
- [ ] Health check passes
- [ ] Persistent storage works across restarts
- [ ] Environment variables documented
- [ ] Setup guide for new users