// Left sidebar: brand, New Chat, search, conversation history (grouped,
// with rename/archive/delete), agents, workspace files, theme and profile.
import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useChatStore } from '../../store/chatStore';
import { useUIStore } from '../../store/uiStore';
import { BrandLogo } from './BrandLogo';
import { Icons } from './Icons';
import { Dropdown, MenuItem, Modal, Button, Input, Avatar } from '../ui/index';
import { chatApi, agentsApi, toolsApi, authApi, ApiError } from '../../lib/api';
import type { Conversation } from '../../types/api';

interface SidebarProps {
  onToggle?: () => void;
  isOpen?: boolean;
  isCollapsed?: boolean;
  onNewChat?: () => void;
  onSelectConversation?: (id: string) => void;
}

function formatTime(ts?: string) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function groupLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.floor((startOfDay(now) - startOfDay(d)) / 86400000);
  if (diff <= 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return 'Previous 7 days';
  if (diff < 30) return 'Previous 30 days';
  return 'Older';
}

const GROUP_ORDER = ['Today', 'Yesterday', 'Previous 7 days', 'Previous 30 days', 'Older'];

export function Sidebar({ onToggle, onNewChat, onSelectConversation }: SidebarProps) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const tenant = useAuthStore((s) => s.tenant);
  const isGuest = useAuthStore((s) => s.isGuest);
  const clearSession = useAuthStore((s) => s.clearSession);
  const conversations = useChatStore((s) => s.conversations);
  const currentConversationId = useChatStore((s) => s.currentConversationId);
  const agents = useChatStore((s) => s.agents);
  const currentAgentId = useChatStore((s) => s.currentAgentId);
  const setCurrentAgent = useChatStore((s) => s.setCurrentAgent);
  const setConversation = useChatStore((s) => s.setConversation);
  const removeConversation = useChatStore((s) => s.removeConversation);
  const updateConversationTitle = useChatStore((s) => s.updateConversationTitle);
  const setConversationArchived = useChatStore((s) => s.setConversationArchived);
  const resetChat = useChatStore((s) => s.reset);
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);
  const addToast = useUIStore((s) => s.addToast);
  const sidebarCollapsed = useUIStore((s) => s.sidebarCollapsed);
  const isMobile = useUIStore((s) => s.isMobile);
  const toggleSidebarCollapsed = useUIStore((s) => s.toggleSidebarCollapsed);
  const setSidebarOpen = useUIStore((s) => s.setSidebarOpen);

  const [query, setQuery] = React.useState('');
  const [showArchived, setShowArchived] = React.useState(false);
  const [renameTarget, setRenameTarget] = React.useState<Conversation | null>(null);
  const [renameValue, setRenameValue] = React.useState('');
  const [deleteTarget, setDeleteTarget] = React.useState<Conversation | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [showFiles, setShowFiles] = React.useState(false);
  const [fileEntries, setFileEntries] = React.useState<{ name: string; type: 'dir' | 'file'; size: number }[]>([]);
  const [filesLoading, setFilesLoading] = React.useState(false);
  const [filePath, setFilePath] = React.useState('.');
  const fileUploadRef = React.useRef<HTMLInputElement>(null);

  const appName = tenant?.branding?.appName || 'PeaceAi';

  const selectConversation = async (id: string) => {
    try {
      const { conversation } = await chatApi.getConversation(id);
      setConversation(conversation);
      if (conversation.agentId) setCurrentAgent(conversation.agentId);
      navigate(`/app/chat/${encodeURIComponent(id)}`);
      onSelectConversation?.(id);
      if (window.innerWidth < 1024) setSidebarOpen(false);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Could not open conversation' });
    }
  };

  const doRename = async () => {
    if (!renameTarget || !renameValue.trim()) return;
    setBusy(true);
    try {
      const { conversation } = await chatApi.renameConversation(renameTarget.id, renameValue.trim());
      updateConversationTitle(conversation.id, conversation.title);
      addToast({ type: 'success', message: 'Conversation renamed' });
      setRenameTarget(null);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Rename failed' });
    } finally {
      setBusy(false);
    }
  };

  const doDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await chatApi.deleteConversation(deleteTarget.id);
      removeConversation(deleteTarget.id);
      addToast({ type: 'success', message: 'Conversation deleted' });
      setDeleteTarget(null);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Delete failed' });
    } finally {
      setBusy(false);
    }
  };

  const doArchiveToggle = async (c: Conversation) => {
    try {
      const next = !c.archived;
      const { conversation } = await chatApi.setArchived(c.id, next);
      setConversationArchived(c.id, Boolean(conversation.archived));
      addToast({ type: 'success', message: next ? 'Conversation archived' : 'Conversation restored' });
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Archive failed' });
    }
  };

  const exportConversation = (c: Conversation) => {
    const agent = agents.find((a) => a.id === c.agentId);
    const lines: string[] = [];
    lines.push(`# ${c.title}`);
    lines.push('');
    lines.push(`Agent: ${agent?.name || 'Unknown'} · ${formatTime(c.createdAt)}`);
    lines.push(`Updated: ${formatTime(c.updatedAt || c.createdAt)}`);
    lines.push('');
    lines.push('---');
    lines.push('');

    for (const m of c.messages) {
      if (m.role === 'tool' || m.role === 'system') continue;
      const who = m.role === 'user' ? 'You' : agent?.name || 'Assistant';
      lines.push(`## ${who}`);
      lines.push('');
      lines.push(m.content);
      lines.push('');
      if (m.sources?.length) {
        lines.push('Sources:');
        for (const s of m.sources) {
          lines.push(`- ${s.documentName}` + (s.preview ? ` — ${s.preview.slice(0, 120)}` : ''));
        }
        lines.push('');
      }
      lines.push('---');
      lines.push('');
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown; charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${c.title.replace(/[^a-z0-9]+/gi, '-').slice(0, 60)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast({ type: 'success', message: 'Conversation exported' });
  };

  const loadFiles = async (path: string) => {
    if (!currentAgentId) return;
    setFilesLoading(true);
    try {
      const res = await toolsApi.listFiles(currentAgentId, path);
      setFileEntries(res.entries || []);
      setFilePath(res.path || path);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Could not list workspace files' });
      setFileEntries([]);
    } finally {
      setFilesLoading(false);
    }
  };

  React.useEffect(() => {
    if (showFiles) void loadFiles(filePath);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showFiles]);

  const uploadWorkspaceFiles = async (files: FileList) => {
    if (!currentAgentId) return;
    try {
      const res = await toolsApi.uploadFiles(currentAgentId, Array.from(files), filePath === '.' ? undefined : filePath);
      addToast({ type: 'success', message: `${res.files.length} file(s) saved to workspace` });
      await loadFiles(filePath);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Upload failed' });
    }
  };

  const logout = async () => {
    try { await authApi.logout(); } catch { /* session may already be gone */ }
    clearSession();
    resetChat();
    navigate('/login');
  };

  const filtered = conversations.filter((c) => {
    if (!showArchived && c.archived) return false;
    if (!query.trim()) return true;
    return c.title.toLowerCase().includes(query.trim().toLowerCase());
  });

  const grouped = React.useMemo(() => {
    const map = new Map<string, Conversation[]>();
    for (const c of filtered) {
      const label = groupLabel(c.updatedAt || c.createdAt);
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(c);
    }
    return GROUP_ORDER.filter((g) => map.has(g)).map((g) => ({ label: g, items: map.get(g)! }));
  }, [filtered]);

  const agentHasTools = agents.some((a) => (a.tools?.enabled || []).length > 0);

  if (sidebarCollapsed && !isMobile) {
    return (
      <aside className="hidden lg:flex w-[68px] flex-col items-center bg-sidebar border-r border-border-soft py-3 gap-2 flex-shrink-0" aria-label="Sidebar collapsed">
        <BrandLogo size="md" />
        <button type="button" onClick={toggleSidebarCollapsed} className="icon-btn mt-1" title="Expand sidebar" aria-label="Expand sidebar">
          <Icons.PanelLeftOpen className="w-5 h-5" />
        </button>
        <button type="button" onClick={() => onNewChat?.()} className="icon-btn" title="New chat" aria-label="New chat">
          <Icons.Plus className="w-5 h-5" />
        </button>
        <button type="button" onClick={() => navigate('/app/chat')} className="icon-btn" title="Chats" aria-label="Chats">
          <Icons.Chat className="w-5 h-5" />
        </button>
        <button type="button" onClick={toggleTheme} className="icon-btn" title="Toggle theme" aria-label="Toggle theme">
          {theme === 'dark' ? <Icons.Sun className="w-5 h-5" /> : <Icons.Moon className="w-5 h-5" />}
        </button>
        <div className="mt-auto">
          <Avatar text={(user?.name?.trim()?.[0] || appName?.[0] || 'P').toUpperCase()} size="md" />
        </div>
      </aside>
    );
  }

  return (
    <aside className="flex h-full w-[280px] max-w-[86vw] flex-col bg-sidebar border-r border-border-soft flex-shrink-0" aria-label="Main navigation">
      <div className="flex items-center gap-2.5 px-4 pt-4 pb-2">
        <BrandLogo size="md" />
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-bold leading-tight truncate">{appName}</div>
          <div className="text-[11px] text-muted leading-tight truncate">{tenant?.name || 'Private AI workspace'}</div>
        </div>
        <button type="button" onClick={toggleSidebarCollapsed} className="icon-btn hidden lg:inline-flex" title="Collapse sidebar" aria-label="Collapse sidebar">
          <Icons.PanelLeftClose className="w-5 h-5" />
        </button>
        {onToggle ? (
          <button type="button" onClick={onToggle} className="icon-btn lg:hidden" aria-label="Close sidebar">
            <Icons.X className="w-5 h-5" />
          </button>
        ) : null}
      </div>

      <div className="px-3 py-2 space-y-2">
        <button
          type="button"
          onClick={() => { onNewChat?.(); if (window.innerWidth < 1024) setSidebarOpen(false); }}
          className="flex w-full items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm font-medium hover:border-accent/50 hover:bg-surface-2 transition-colors"
        >
          <Icons.Plus className="w-4 h-4 text-accent-text" />
          <span>New chat</span>
          <span className="ml-auto text-[10px] text-muted border border-border rounded px-1.5 py-0.5 hidden sm:inline">Ctrl K</span>
        </button>
        <div className="relative">
          <Icons.Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations…"
            aria-label="Search conversations"
            className="w-full rounded-xl border border-border bg-surface-2 py-2 pl-9 pr-3 text-sm placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/25 focus:outline-none"
          />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-2 min-h-0">
        <div className="eyebrow px-1 pt-1">Agents &amp; models</div>
        <div className="space-y-0.5 mb-3">
          {agents.length ? agents.map((a) => {
            const active = a.id === currentAgentId;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setCurrentAgent(a.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${active ? 'bg-surface-2 text-text font-medium' : 'text-text-soft hover:bg-surface-2/70'}`}
                title={a.description || a.name}
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-surface-3 text-xs flex-shrink-0" aria-hidden="true">
                  {a.icon ? a.icon.slice(0, 2) : '✦'}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block truncate">{a.name}</span>
                  {a.model ? <span className="block truncate text-[11px] text-muted">{a.model}</span> : null}
                </span>
                {active ? <Icons.Check className="w-4 h-4 text-accent-text flex-shrink-0" /> : null}
              </button>
            );
          }) : (
            <p className="px-2 py-1 text-xs text-muted">No agents available yet. An admin can create one in Admin.</p>
          )}
        </div>

        {agentHasTools ? (
          <div className="mb-3">
            <div className="eyebrow px-1">Workspace</div>
            <button
              type="button"
              onClick={() => setShowFiles((v) => !v)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-text-soft hover:bg-surface-2/70 transition-colors"
              aria-expanded={showFiles}
            >
              <Icons.Folder className="w-4 h-4" />
              <span className="flex-1 text-left">Project files</span>
              <span className={`inline-block transition-transform ${showFiles ? 'rotate-90' : ''}`}><Icons.Chevron className="w-3.5 h-3.5" /></span>
            </button>
            {showFiles ? (
              <div className="mt-1 rounded-xl border border-border-soft bg-surface-2/60 p-2">
                <div className="flex items-center justify-between px-1 pb-1.5">
                  <span className="font-mono text-[11px] text-muted truncate">{filePath === '.' ? 'workspace /' : `workspace / ${filePath}`}</span>
                  <div className="flex gap-1">
                    {filePath !== '.' ? (
                      <button type="button" onClick={() => { const parent = filePath.split('/').slice(0, -1).join('/') || '.'; setFilePath(parent); void loadFiles(parent); }} className="text-[11px] text-accent-text hover:underline px-1">Up</button>
                    ) : null}
                    <button type="button" onClick={() => fileUploadRef.current?.click()} className="text-[11px] text-accent-text hover:underline px-1">Upload</button>
                  </div>
                </div>
                <input
                  ref={fileUploadRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => { if (e.target.files) void uploadWorkspaceFiles(e.target.files); e.target.value = ''; }}
                  aria-label="Upload workspace files"
                />
                {filesLoading ? (
                  <p className="px-1 py-2 text-xs text-muted">Loading files…</p>
                ) : fileEntries.length ? (
                  <ul className="space-y-0.5 max-h-48 overflow-y-auto">
                    {fileEntries.map((entry) => (
                      <li key={entry.name}>
                        {entry.type === 'dir' ? (
                          <button type="button" onClick={() => { const next = filePath === '.' ? entry.name : `${filePath}/${entry.name}`; setFilePath(next); void loadFiles(next); }} className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-xs text-text-soft hover:bg-surface-3">
                            <Icons.Folder className="w-3.5 h-3.5 flex-shrink-0" />
                            <span className="truncate">{entry.name}/</span>
                          </button>
                        ) : (
                          <a
                            href={toolsApi.downloadFile(currentAgentId || '', filePath === '.' ? entry.name : `${filePath}/${entry.name}`)}
                            className="flex items-center gap-2 rounded-md px-1.5 py-1 text-xs text-text-soft hover:bg-surface-3 no-underline"
                            title="Download file"
                          >
                            <Icons.File className="w-3.5 h-3.5 flex-shrink-0" />
                            <span className="truncate flex-1">{entry.name}</span>
                            <span className="text-muted">{entry.size > 1024 * 1024 ? `${(entry.size / 1048576).toFixed(1)} MB` : entry.size > 1024 ? `${(entry.size / 1024).toFixed(1)} KB` : `${entry.size} B`}</span>
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-1 py-2 text-xs text-muted">No files yet — upload some for coding agents.</p>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="flex items-center justify-between px-1">
          <span className="eyebrow !mb-0">History</span>
          <button type="button" onClick={() => setShowArchived((v) => !v)} className="text-[11px] text-muted hover:text-text transition-colors">
            {showArchived ? 'Hide archived' : 'Archived'}
          </button>
        </div>
        <div className="mt-1.5 space-y-3">
          {grouped.length ? grouped.map((group) => (
            <div key={group.label}>
              <div className="px-1.5 pb-1 text-[11px] font-semibold text-muted uppercase tracking-wide">{group.label}</div>
              <ul className="space-y-0.5">
                {group.items.map((c) => {
                  const active = c.id === currentConversationId;
                  return (
                    <li key={c.id} className={`group flex items-center rounded-lg ${active ? 'bg-surface-2' : 'hover:bg-surface-2/70'}`}>
                      <button
                        type="button"
                        onClick={() => void selectConversation(c.id)}
                        className="flex-1 min-w-0 px-2.5 py-2 text-left"
                        title={c.title}
                      >
                        <span className={`block truncate text-sm ${active ? 'text-text font-medium' : 'text-text-soft'}`}>{c.title}</span>
                        <span className="block truncate text-[11px] text-muted">
                          {c.messageCount != null ? `${c.messageCount} messages` : ''}
                          {c.archived ? ' · archived' : ''}
                        </span>
                      </button>
                      <Dropdown
                        align="right"
                        trigger={
                          <button type="button" className="icon-btn icon-btn-sm opacity-0 group-hover:opacity-100 focus-within:opacity-100 mr-1" aria-label={`Options for ${c.title}`} title="Conversation options">
                            <Icons.ChevronDown className="w-4 h-4 rotate-180" />
                          </button>
                        }
                      >
                        <MenuItem icon={<Icons.Edit className="w-4 h-4" />} onClick={() => { setRenameTarget(c); setRenameValue(c.title); }}>Rename</MenuItem>
                        <MenuItem icon={<Icons.Archive className="w-4 h-4" />} onClick={() => void doArchiveToggle(c)}>{c.archived ? 'Restore' : 'Archive'}</MenuItem>
                        <MenuItem icon={<Icons.Download className="w-4 h-4" />} onClick={() => void exportConversation(c)}>Export</MenuItem>
                        <MenuItem icon={<Icons.Trash className="w-4 h-4" />} danger onClick={() => setDeleteTarget(c)}>Delete</MenuItem>
                      </Dropdown>
                    </li>
                  );
                })}
              </ul>
            </div>
          )) : (
            <p className="px-2 py-3 text-xs text-muted">
              {query ? `No conversations match “${query}”.` : showArchived ? 'No archived conversations.' : 'No conversations yet. Start a new chat above.'}
            </p>
          )}
        </div>
      </nav>

      <div className="border-t border-border-soft px-3 py-2.5 space-y-0.5">
        <button type="button" onClick={() => navigate('/app/settings')} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-text-soft hover:bg-surface-2 transition-colors">
          <Icons.Settings className="w-4 h-4" /> Settings
        </button>
        {user?.role === 'admin' || user?.isPlatformAdmin ? (
          <button type="button" onClick={() => navigate('/app/admin')} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-text-soft hover:bg-surface-2 transition-colors">
            <Icons.Shield className="w-4 h-4" /> Admin
          </button>
        ) : null}
        <button type="button" onClick={toggleTheme} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-text-soft hover:bg-surface-2 transition-colors">
          {theme === 'dark' ? <Icons.Sun className="w-4 h-4" /> : <Icons.Moon className="w-4 h-4" />}
          {theme === 'dark' ? 'Light mode' : 'Dark mode'}
        </button>
      </div>

      <div className="border-t border-border-soft px-3 py-3">
        <div className="flex items-center gap-2.5">
          <Avatar src={user?.oauthPicture} text={(user?.name?.trim()?.[0] || appName?.[0] || 'P').toUpperCase()} size="md" />
          <div className="flex-1 min-w-0">
            <div className="truncate text-sm font-semibold">{user?.name || 'Guest'}</div>
            <div className="truncate text-[11px] text-muted">{isGuest ? 'Guest session' : user?.email || tenant?.name}</div>
          </div>
          {isGuest ? (
            <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>Sign in</Button>
          ) : (
            <button type="button" onClick={() => void logout()} className="icon-btn" title="Sign out" aria-label="Sign out">
              <Icons.Logout className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename conversation"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenameTarget(null)}>Cancel</Button>
            <Button onClick={() => void doRename()} isLoading={busy} disabled={!renameValue.trim()}>Save</Button>
          </>
        }
      >
        <Input
          label="Title"
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void doRename(); }}
          autoFocus
          maxLength={120}
        />
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete conversation?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" onClick={() => void doDelete()} isLoading={busy}>Delete</Button>
          </>
        }
      >
        <p className="text-sm text-text-soft m-0">
          “{deleteTarget?.title}” and all of its messages will be permanently deleted. This cannot be undone.
        </p>
      </Modal>
    </aside>
  );
}

// Re-exported helper so ChatPage can refresh the agent list after admin edits.
export async function refreshAgents() {
  const { agents } = await agentsApi.list();
  useChatStore.getState().setAgents(agents);
}