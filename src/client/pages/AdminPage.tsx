// AdminPage — workspace administration backed by the real admin APIs.
import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';
import { useUIStore } from '../store/uiStore';
import { adminApi, agentsApi, shareApi, healthApi, ApiError } from '../lib/api';
import { Button, Input, Select, Textarea, Card, Badge, Modal, Skeleton, Checkbox } from '../components/ui/index';
import { Icons } from '../components/layout/Icons';
import { AGENT_TEMPLATES } from '../types/agent';
import type { Agent, Provider, KnowledgeBase, Document, User } from '../types/api';

type TabId = 'overview' | 'providers' | 'agents' | 'knowledge' | 'users' | 'branding';
const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <Icons.Spark className="w-4 h-4" /> },
  { id: 'providers', label: 'Providers', icon: <Icons.Blocks className="w-4 h-4" /> },
  { id: 'agents', label: 'Agents', icon: <Icons.Chat className="w-4 h-4" /> },
  { id: 'knowledge', label: 'Knowledge', icon: <Icons.Document className="w-4 h-4" /> },
  { id: 'users', label: 'Users', icon: <Icons.User className="w-4 h-4" /> },
  { id: 'branding', label: 'Workspace', icon: <Icons.Settings className="w-4 h-4" /> },
];
const TOOL_OPTIONS = [
  { value: 'list_files', label: 'List files' },
  { value: 'read_file', label: 'Read file' },
  { value: 'search_files', label: 'Search files' },
  { value: 'write_file', label: 'Write file (approval)' },
  { value: 'edit_file', label: 'Edit file (approval)' },
  { value: 'run_command', label: 'Run command (approval)' },
];
function errMsg(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : err instanceof Error ? err.message : fallback;
}
export function AdminPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const tenant = useAuthStore((s) => s.tenant);
  const setTenant = useAuthStore((s) => s.setTenant);
  const setAgentsStore = useChatStore((s) => s.setAgents);
  const addToast = useUIStore((s) => s.addToast);
  const isAdmin = user?.role === 'admin' || user?.isPlatformAdmin;

  const [tab, setTab] = React.useState<TabId>('overview');
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [counts, setCounts] = React.useState<Record<string, number>>({});
  const [providers, setProviders] = React.useState<Provider[]>([]);
  const [agents, setAgents] = React.useState<Agent[]>([]);
  const [knowledgeBases, setKnowledgeBases] = React.useState<KnowledgeBase[]>([]);
  const [users, setUsers] = React.useState<User[]>([]);
  const [feedbackSummary, setFeedbackSummary] = React.useState<Record<string, unknown> | null>(null);
  const [auditRows, setAuditRows] = React.useState<Record<string, unknown>[]>([]);
  const [health, setHealth] = React.useState<Record<string, unknown> | null>(null);

  const [providerModal, setProviderModal] = React.useState(false);
  const [editingProvider, setEditingProvider] = React.useState<Provider | null>(null);
  const [pName, setPName] = React.useState('');
  const [pKind, setPKind] = React.useState('openai');
  const [pBaseUrl, setPBaseUrl] = React.useState('');
  const [pModel, setPModel] = React.useState('');
  const [pApiKey, setPApiKey] = React.useState('');
  const [pEnabled, setPEnabled] = React.useState(true);
  const [pBusy, setPBusy] = React.useState(false);
  const [revealed, setRevealed] = React.useState<Record<string, string>>({});
  const [testingId, setTestingId] = React.useState<string | null>(null);

  const [agentModal, setAgentModal] = React.useState(false);
  const [editingAgent, setEditingAgent] = React.useState<Agent | null>(null);
  const [aName, setAName] = React.useState('');
  const [aDescription, setADescription] = React.useState('');
  const [aIcon, setAIcon] = React.useState('✨');
  const [aPersona, setAPersona] = React.useState('');
  const [aProviderId, setAProviderId] = React.useState('');
  const [aModel, setAModel] = React.useState('');
  const [aTemplate, setATemplate] = React.useState('');
  const [aTools, setATools] = React.useState<string[]>([]);
  const [aApproval, setAApproval] = React.useState(true);
  const [aTemp, setATemp] = React.useState('0.6');
  const [aMaxTokens, setAMaxTokens] = React.useState('2048');
  const [aKbIds, setAKbIds] = React.useState<string[]>([]);
  const [aBusy, setABusy] = React.useState(false);
  const [deleteAgentTarget, setDeleteAgentTarget] = React.useState<Agent | null>(null);
  const [shareTarget, setShareTarget] = React.useState<Agent | null>(null);
  const [shareLimit, setShareLimit] = React.useState('10');
  const [shareBasis, setShareBasis] = React.useState('messages');
  const [shareBusy, setShareBusy] = React.useState(false);
  const [shareUrlResult, setShareUrlResult] = React.useState<string | null>(null);

  const [kbModal, setKbModal] = React.useState(false);
  const [kbName, setKbName] = React.useState('');
  const [kbDesc, setKbDesc] = React.useState('');
  const [kbProviderId, setKbProviderId] = React.useState('');
  const [kbModel, setKbModel] = React.useState('');
  const [kbBusy, setKbBusy] = React.useState(false);
  const [docsByKb, setDocsByKb] = React.useState<Record<string, Document[]>>({});
  const kbFileRefs = React.useRef<Record<string, HTMLInputElement | null>>({});

  const [userModal, setUserModal] = React.useState(false);
  const [uName, setUName] = React.useState('');
  const [uEmail, setUEmail] = React.useState('');
  const [uPassword, setUPassword] = React.useState('');
  const [uRole, setURole] = React.useState('member');
  const [uBusy, setUBusy] = React.useState(false);

  const [brandName, setBrandName] = React.useState('');
  const [brandTagline, setBrandTagline] = React.useState('');
  const [brandLogoText, setBrandLogoText] = React.useState('');
  const [guestEnabled, setGuestEnabled] = React.useState(true);
  const [guestBasis, setGuestBasis] = React.useState('messages');
  const [guestLimit, setGuestLimit] = React.useState('10');
  const [guestAgentId, setGuestAgentId] = React.useState('');
  const [brandBusy, setBrandBusy] = React.useState(false);const load = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [overview, provs, ags, kbs, us, fb, audit] = await Promise.all([
        adminApi.overview() as Promise<{ counts: Record<string, number> }>,
        adminApi.providers(),
        agentsApi.adminList(),
        adminApi.knowledgeBases(),
        adminApi.users(),
        adminApi.feedbackSummary().catch(() => ({}) as Record<string, unknown>),
        adminApi.audit().catch(() => ({ audit: [] }) as { audit: Record<string, unknown>[] }),
      ]);
      setCounts(overview.counts || {});
      setProviders(provs.providers || []);
      setAgents(ags.agents || []);
      setAgentsStore(ags.agents || []);
      setKnowledgeBases(kbs.knowledgeBases || []);
      setUsers(us.users || []);
      setFeedbackSummary(fb as Record<string, unknown>);
      setAuditRows(((audit as { audit?: Record<string, unknown>[] }).audit || []).slice(0, 12));
      try {
        setHealth((await healthApi.check()) as unknown as Record<string, unknown>);
      } catch { /* optional */ }
    } catch (err) {
      setLoadError(errMsg(err, 'Could not load admin data'));
    } finally {
      setLoading(false);
    }
  }, [setAgentsStore]);

  React.useEffect(() => {
    if (!isAdmin) return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  React.useEffect(() => {
    if (tenant?.branding) {
      setBrandName(tenant.branding.appName || '');
      setBrandTagline(tenant.branding.tagline || '');
      setBrandLogoText(tenant.branding.logoText || '');
    }
    if (tenant?.guestAccess) {
      setGuestEnabled(tenant.guestAccess.enabled !== false);
      setGuestBasis(tenant.guestAccess.basis || 'messages');
      setGuestLimit(String(tenant.guestAccess.limit ?? 10));
      setGuestAgentId(tenant.guestAccess.agentId || '');
    }
  }, [tenant]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center fade-up">
        <div className="state-glyph mx-auto"><Icons.Lock className="w-5 h-5" /></div>
        <h1 className="text-xl font-bold">Admin access required</h1>
        <p className="text-muted text-sm mt-2">Only workspace admins can open this console. Ask your admin if you need provider or agent changes.</p>
        <Button className="mt-5" onClick={() => navigate('/app/chat')}>Back to chat</Button>
      </div>
    );
  }

  const openProviderCreate = () => {
    setEditingProvider(null);
    setPName(''); setPKind('openai'); setPBaseUrl(''); setPModel(''); setPApiKey(''); setPEnabled(true);
    setProviderModal(true);
  };
  const openProviderEdit = (p: Provider) => {
    setEditingProvider(p);
    setPName(p.name); setPKind(p.kind); setPBaseUrl(p.baseUrl || ''); setPModel(p.model || ''); setPApiKey(''); setPEnabled(p.enabled !== false);
    setProviderModal(true);
  };
  const saveProvider = async () => {
    setPBusy(true);
    try {
      const payload: Record<string, unknown> = {
        name: pName.trim(), kind: pKind, baseUrl: pBaseUrl.trim(), model: pModel.trim(), enabled: pEnabled,
      };
      if (editingProvider) {
        if (pApiKey) payload.apiKey = pApiKey;
        await adminApi.updateProvider(editingProvider.id, payload);
        addToast({ type: 'success', message: 'Provider updated' });
      } else {
        payload.apiKey = pApiKey;
        await adminApi.createProvider(payload);
        addToast({ type: 'success', message: 'Provider created. Use Test to verify the connection.' });
      }
      setProviderModal(false);
      await load();
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Could not save provider') });
    } finally {
      setPBusy(false);
    }
  };
  const testProvider = async (id: string) => {
    setTestingId(id);
    try {
      const res = (await adminApi.testProvider(id)) as { ok?: boolean; models?: string[] };
      addToast({ type: 'success', message: `Connection OK — ${res.models?.length ?? 0} model(s) listed` });
    } catch (err) {
      addToast({ type: 'error', message: `Test failed: ${errMsg(err, 'provider unreachable')}` });
    } finally {
      setTestingId(null);
    }
  };
  const revealKey = async (p: Provider) => {
    try {
      const res = await adminApi.revealKey(p.id);
      setRevealed((r) => ({ ...r, [p.id]: res.apiKey || '(no key stored)' }));
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Could not reveal key') });
    }
  };
  const deleteProvider = async (p: Provider) => {
    try {
      await adminApi.deleteProvider(p.id);
      addToast({ type: 'success', message: 'Provider deleted' });
      await load();
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Delete failed') });
    }
  };const applyTemplate = (tplId: string) => {
    setATemplate(tplId);
    const tpl = AGENT_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    if (tpl.agent.persona) setAPersona(String(tpl.agent.persona));
    if (tpl.agent.tools?.enabled) setATools([...tpl.agent.tools.enabled]);
    if (tpl.agent.generation?.temperature != null) setATemp(String(tpl.agent.generation.temperature));
    if (tpl.agent.generation?.maxTokens) setAMaxTokens(String(tpl.agent.generation.maxTokens));
  };
  const openAgentCreate = () => {
    setEditingAgent(null);
    setAName(''); setADescription(''); setAIcon('✨'); setAPersona('You are PeaceAi, a helpful assistant.');
    setAProviderId(providers.find((p) => p.enabled !== false)?.id || '');
    setAModel(''); setATemplate(''); setATools([]); setAApproval(true); setATemp('0.6'); setAMaxTokens('2048'); setAKbIds([]);
    setAgentModal(true);
  };
  const openAgentEdit = (a: Agent) => {
    setEditingAgent(a);
    setAName(a.name); setADescription(a.description || ''); setAIcon(a.icon || '✨'); setAPersona(a.persona || '');
    setAProviderId(a.providerId || ''); setAModel(a.model || ''); setATemplate('');
    setATools([...(a.tools?.enabled || [])]); setAApproval(a.tools?.approvalRequired !== false);
    setATemp(String(a.generation?.temperature ?? 0.6)); setAMaxTokens(String(a.generation?.maxTokens ?? 2048));
    setAKbIds([...(a.knowledgeBaseIds || [])]);
    setAgentModal(true);
  };
  const saveAgent = async () => {
    if (!aName.trim()) { addToast({ type: 'error', message: 'Agent name is required' }); return; }
    setABusy(true);
    try {
      const payload: Record<string, unknown> = {
        name: aName.trim(),
        description: aDescription.trim(),
        icon: aIcon.trim() || '✨',
        accent: '#10A37F',
        persona: aPersona.trim() || 'You are PeaceAi, a helpful assistant.',
        providerId: aProviderId || null,
        model: aModel.trim(),
        knowledgeBaseIds: aKbIds,
        generation: { temperature: Number(aTemp) || 0.6, maxTokens: Math.round(Number(aMaxTokens) || 2048) },
        tools: { enabled: aTools, approvalRequired: aApproval },
      };
      if (editingAgent) {
        await agentsApi.adminUpdate(editingAgent.id, payload);
        addToast({ type: 'success', message: 'Agent updated' });
      } else {
        await agentsApi.adminCreate(payload);
        addToast({ type: 'success', message: 'Agent created' });
      }
      setAgentModal(false);
      await load();
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Could not save agent') });
    } finally {
      setABusy(false);
    }
  };
  const deleteAgent = async () => {
    if (!deleteAgentTarget) return;
    try {
      await agentsApi.adminDelete(deleteAgentTarget.id);
      addToast({ type: 'success', message: 'Agent deleted' });
      setDeleteAgentTarget(null);
      await load();
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Delete failed') });
    }
  };
  const openShare = (a: Agent) => {
    setShareTarget(a);
    setShareLimit(String(a.share?.limit ?? 10));
    setShareBasis(a.share?.basis || 'messages');
    setShareUrlResult(a.shareToken ? `${window.location.origin}/share/${a.shareToken}` : null);
  };
  const saveShare = async () => {
    if (!shareTarget) return;
    setShareBusy(true);
    try {
      const res = (await shareApi.enable(shareTarget.id, { limit: Number(shareLimit) || 10, basis: shareBasis })) as { shareUrl?: string; token?: string };
      const url = res.shareUrl ? `${window.location.origin}${res.shareUrl.startsWith('/') ? res.shareUrl : `/${res.shareUrl}`}` : res.token ? `${window.location.origin}/share/${res.token}` : null;
      setShareUrlResult(url);
      addToast({ type: 'success', message: 'Share link enabled' });
      await load();
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Could not enable sharing') });
    } finally {
      setShareBusy(false);
    }
  };
  const disableShare = async () => {
    if (!shareTarget) return;
    setShareBusy(true);
    try {
      await shareApi.disable(shareTarget.id);
      setShareUrlResult(null);
      addToast({ type: 'success', message: 'Share link disabled' });
      await load();
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Could not disable sharing') });
    } finally {
      setShareBusy(false);
    }
  };const createKb = async () => {
    if (!kbName.trim()) { addToast({ type: 'error', message: 'Knowledge base name is required' }); return; }
    setKbBusy(true);
    try {
      await adminApi.createKnowledgeBase({ name: kbName.trim(), description: kbDesc.trim(), embeddingProviderId: kbProviderId, embeddingModel: kbModel.trim() });
      addToast({ type: 'success', message: 'Knowledge base created' });
      setKbModal(false);
      setKbName(''); setKbDesc(''); setKbModel('');
      await load();
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Could not create knowledge base') });
    } finally {
      setKbBusy(false);
    }
  };
  const loadDocs = async (kbId: string) => {
    try {
      const res = await adminApi.listDocuments(kbId);
      setDocsByKb((d) => ({ ...d, [kbId]: res.documents || [] }));
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Could not list documents') });
    }
  };
  const uploadDocs = async (kbId: string, files: FileList) => {
    try {
      const res = await adminApi.uploadDocuments(kbId, Array.from(files));
      const failed = (res.documents || []).filter((d) => d.status === 'error');
      addToast({
        type: failed.length ? 'error' : 'success',
        message: failed.length ? `Uploaded with ${failed.length} error(s): ${failed.map((d) => d.name).join(', ')}` : `${res.documents?.length || 0} document(s) indexed`,
      });
      await load();
      await loadDocs(kbId);
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Upload failed') });
    }
  };
  const deleteKb = async (kb: KnowledgeBase) => {
    try {
      await adminApi.deleteKnowledgeBase(kb.id);
      addToast({ type: 'success', message: 'Knowledge base deleted' });
      await load();
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Delete failed') });
    }
  };
  const deleteDoc = async (kbId: string, doc: Document) => {
    try {
      await adminApi.deleteDocument(kbId, doc.id);
      addToast({ type: 'success', message: 'Document deleted' });
      await load();
      await loadDocs(kbId);
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Delete failed') });
    }
  };

  const createUser = async () => {
    if (!uName.trim() || !uEmail.trim() || uPassword.length < 8) {
      addToast({ type: 'error', message: 'Name, a valid email and an 8+ character password are required' });
      return;
    }
    setUBusy(true);
    try {
      await adminApi.createUser({ email: uEmail.trim(), password: uPassword, name: uName.trim(), role: uRole as 'admin' | 'member' });
      addToast({ type: 'success', message: 'User created' });
      setUserModal(false);
      setUName(''); setUEmail(''); setUPassword('');
      await load();
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Could not create user') });
    } finally {
      setUBusy(false);
    }
  };
  const toggleUserActive = async (u: User) => {
    try {
      await adminApi.updateUser(u.id, { active: u.active === false ? true : false });
      addToast({ type: 'success', message: u.active === false ? 'User re-enabled' : 'User disabled' });
      await load();
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Update failed') });
    }
  };
  const deleteUser = async (u: User) => {
    try {
      await adminApi.deleteUser(u.id);
      addToast({ type: 'success', message: 'User deleted' });
      await load();
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Delete failed') });
    }
  };

  const saveBranding = async () => {
    setBrandBusy(true);
    try {
      const res = (await adminApi.branding({ appName: brandName.trim(), tagline: brandTagline.trim(), logoText: brandLogoText.trim() })) as { tenant?: typeof tenant };
      if (res.tenant) setTenant(res.tenant);
      addToast({ type: 'success', message: 'Workspace branding saved' });
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Could not save branding') });
    } finally {
      setBrandBusy(false);
    }
  };
  const saveGuestAccess = async () => {
    setBrandBusy(true);
    try {
      await adminApi.guestAccess({ enabled: guestEnabled, basis: guestBasis as 'messages' | 'sessions', limit: Number(guestLimit) || 10, agentId: guestAgentId || null });
      addToast({ type: 'success', message: 'Guest access updated' });
      await load();
    } catch (err) {
      addToast({ type: 'error', message: errMsg(err, 'Could not update guest access') });
    } finally {
      setBrandBusy(false);
    }
  };

  const providerOptions = providers.map((p) => ({ value: p.id, label: `${p.name} (${p.kind})${p.enabled === false ? ' — disabled' : ''}` }));return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-8 fade-up">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold">Admin</h1>
          <p className="text-muted text-sm mt-1">
            {tenant?.branding?.appName || 'PeaceAi'} workspace · {tenant?.name} · API keys stay encrypted on the server and are never sent to browsers except an audited, on-demand reveal.
          </p>
        </div>
        <Button variant="secondary" onClick={() => void load()} leftIcon={<Icons.Refresh className="w-4 h-4" />}>Refresh</Button>
      </div>

      <div className="flex gap-1 overflow-x-auto pb-1 mb-5 -mx-1 px-1" role="tablist" aria-label="Admin sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors ${tab === t.id ? 'bg-accent text-white' : 'border border-border text-text-soft hover:bg-surface-2'}`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {loadError ? (
        <div className="alert alert-error" role="alert">
          <span className="flex-1">{loadError}</span>
          <Button variant="secondary" size="sm" onClick={() => void load()}>Retry</Button>
        </div>
      ) : null}

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Loading admin data">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : tab === 'overview' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              ['Users', counts.users ?? 0],
              ['Agents', counts.agents ?? 0],
              ['Knowledge bases', counts.knowledgeBases ?? 0],
              ['Documents', counts.documents ?? 0],
              ['Conversations', counts.conversations ?? 0],
            ].map(([label, value]) => (
              <Card key={label as string} className="p-4">
                <div className="text-[11px] uppercase tracking-wide text-muted font-semibold">{label}</div>
                <div className="text-2xl font-bold mt-1">{value}</div>
              </Card>
            ))}
          </div>
          <div className="grid lg:grid-cols-2 gap-5">
            <Card className="p-5">
              <div className="card-head">
                <div><h2>Providers</h2><p>Connection health for every configured model provider.</p></div>
                <Icons.Blocks className="w-5 h-5 text-muted" />
              </div>
              {providers.length ? (
                <ul className="space-y-2">
                  {providers.map((p) => (
                    <li key={p.id} className="flex items-center gap-2 rounded-xl border border-border-soft bg-surface-2 px-3 py-2.5">
                      <span className="flex-1 min-w-0">
                        <span className="block truncate text-sm font-medium">{p.name}</span>
                        <span className="block truncate text-xs text-muted">{p.kind}{p.model ? ` · ${p.model}` : ''}{p.baseUrl ? ` · ${p.baseUrl}` : ''}</span>
                      </span>
                      <Badge variant={p.enabled === false ? 'danger' : p.hasApiKey || p.kind === 'local' || p.kind === 'ollama' ? 'success' : 'warn'}>
                        {p.enabled === false ? 'disabled' : p.hasApiKey ? 'key set' : p.kind === 'local' ? 'built-in' : 'no key'}
                      </Badge>
                      <Button variant="secondary" size="sm" isLoading={testingId === p.id} onClick={() => void testProvider(p.id)}>Test</Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">No providers yet. Add one in the Providers tab — the built-in PeaceAi Local provider answers offline without an API key.</p>
              )}
              {health ? (
                <p className="text-xs text-muted mt-4">
                  Server: storage {String(health.storage || 'sqlite')} · sandbox {String((health.sandbox as Record<string, unknown>)?.mode || 'host')} · OCR {String((health.ocr as Record<string, unknown>)?.available ?? false)}
                </p>
              ) : null}
            </Card>
            <Card className="p-5">
              <div className="card-head">
                <div><h2>Feedback</h2><p>Thumbs ratings recorded from chat responses.</p></div>
                <Icons.ThumbsUp className="w-5 h-5 text-muted" />
              </div>
              {feedbackSummary && typeof feedbackSummary.total === 'number' ? (
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-surface-2 py-3"><div className="text-xl font-bold">{String(feedbackSummary.total)}</div><div className="text-[11px] text-muted uppercase tracking-wide">Total</div></div>
                  <div className="rounded-xl bg-surface-2 py-3"><div className="text-xl font-bold text-success">{String(feedbackSummary.positive ?? 0)}</div><div className="text-[11px] text-muted uppercase tracking-wide">Positive</div></div>
                  <div className="rounded-xl bg-surface-2 py-3"><div className="text-xl font-bold">{String(feedbackSummary.average ?? 0)}</div><div className="text-[11px] text-muted uppercase tracking-wide">Average / 5</div></div>
                </div>
              ) : (
                <p className="text-sm text-muted">No feedback recorded yet.</p>
              )}
              <h3 className="text-sm font-semibold mt-5 mb-2">Recent audit activity</h3>
              {auditRows.length ? (
                <ul className="space-y-1.5 max-h-56 overflow-y-auto">
                  {auditRows.map((row, i) => (
                    <li key={`${String(row.id || i)}`} className="flex items-center gap-2 text-xs rounded-lg bg-surface-2 px-2.5 py-2">
                      <span className="font-mono font-semibold text-accent-text truncate">{String(row.action || row.type || 'event')}</span>
                      <span className="text-muted truncate flex-1">{String(row.ts || row.createdAt || '')}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">No audit events yet.</p>
              )}
            </Card>
          </div>
        </div>
      ) : tab === 'providers' ? (
        <Card className="p-5 sm:p-6">
          <div className="card-head">
            <div><h2>Model providers</h2><p>OpenAI-compatible, Anthropic, Ollama and the built-in local model. Keys are encrypted server-side.</p></div>
            <Button onClick={openProviderCreate} leftIcon={<Icons.Plus className="w-4 h-4" />}>Add provider</Button>
          </div>
          {providers.length ? (
            <div className="space-y-2.5">
              {providers.map((p) => (
                <div key={p.id} className="rounded-xl border border-border-soft bg-surface-2 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">{p.name}</span>
                    <Badge>{p.kind}</Badge>
                    {p.isBuiltIn ? <Badge variant="info">built-in</Badge> : null}
                    <Badge variant={p.enabled === false ? 'danger' : 'success'}>{p.enabled === false ? 'disabled' : 'enabled'}</Badge>
                    {p.hasApiKey ? <Badge variant="success">key stored</Badge> : <Badge variant="warn">no key</Badge>}
                    <span className="ml-auto flex flex-wrap gap-1.5">
                      <Button variant="secondary" size="sm" isLoading={testingId === p.id} onClick={() => void testProvider(p.id)}>Test</Button>
                      <Button variant="secondary" size="sm" onClick={() => openProviderEdit(p)}>Edit</Button>
                      {p.hasApiKey ? (
                        <Button variant="secondary" size="sm" onClick={() => (revealed[p.id] ? setRevealed((r) => { const n = { ...r }; delete n[p.id]; return n; }) : void revealKey(p))}>
                          {revealed[p.id] ? 'Hide key' : 'Reveal key'}
                        </Button>
                      ) : null}
                      {!p.isBuiltIn ? <Button variant="danger" size="sm" onClick={() => void deleteProvider(p)}>Delete</Button> : null}
                    </span>
                  </div>
                  <div className="text-xs text-muted mt-1.5 break-all">
                    {p.baseUrl || '(default endpoint)'} · model: {p.model || '(agent default)'}
                  </div>
                  {revealed[p.id] ? (
                    <div className="mt-2 rounded-lg bg-surface border border-border px-3 py-2 font-mono text-xs break-all" aria-label="API key">
                      {revealed[p.id]}
                      <span className="block text-[11px] text-warn font-sans mt-1">Revealing is written to the audit log. Keep this key secret.</span>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No providers configured. Add an OpenAI-compatible endpoint with your API key, or use the built-in local provider that ships with PeaceAi.</p>
          )}
        </Card>
      ) : tab === 'agents' ? (
        <Card className="p-5 sm:p-6">
          <div className="card-head">
            <div><h2>Agents</h2><p>Each agent binds a provider + model, a persona, tools and optional knowledge bases.</p></div>
            <Button onClick={openAgentCreate} leftIcon={<Icons.Plus className="w-4 h-4" />}>New agent</Button>
          </div>
          {agents.length ? (
            <div className="grid md:grid-cols-2 gap-3">
              {agents.map((a) => (
                <div key={a.id} className="rounded-xl border border-border-soft bg-surface-2 px-4 py-3.5">
                  <div className="flex items-start gap-2.5">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-surface-3 text-base flex-shrink-0" aria-hidden="true">{a.icon || '✨'}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm truncate">{a.name}</div>
                      <div className="text-xs text-muted truncate">{a.model || 'provider default model'}{a.isGuestDefault ? ' · guest default' : ''}</div>
                    </div>
                    <Badge variant={a.providerId ? 'success' : 'warn'}>{a.providerId ? 'model linked' : 'no provider'}</Badge>
                  </div>
                  {a.description ? <p className="text-xs text-text-soft mt-2 line-clamp-2">{a.description}</p> : null}
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {(a.tools?.enabled || []).map((t) => <Badge key={t}>{t}</Badge>)}
                    {(a.knowledgeBaseIds || []).length ? <Badge variant="info">{a.knowledgeBaseIds!.length} knowledge base(s)</Badge> : null}
                    {a.share?.enabled !== false && a.shareToken ? <Badge variant="success">public link</Badge> : null}
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-3.5">
                    <Button variant="secondary" size="sm" onClick={() => openAgentEdit(a)}>Edit</Button>
                    <Button variant="secondary" size="sm" onClick={() => openShare(a)} leftIcon={<Icons.Share className="w-3.5 h-3.5" />}>Share link</Button>
                    <Button variant="danger" size="sm" onClick={() => setDeleteAgentTarget(a)}>Delete</Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No agents yet. Create one from a template or a blank persona.</p>
          )}
        </Card>) : tab === 'knowledge' ? (
        <Card className="p-5 sm:p-6">
          <div className="card-head">
            <div><h2>Knowledge bases</h2><p>Upload PDF, DOCX, TXT, CSV, JSON and code files. Text is chunked with headings preserved and cited in answers.</p></div>
            <Button onClick={() => setKbModal(true)} leftIcon={<Icons.Plus className="w-4 h-4" />}>New base</Button>
          </div>
          {knowledgeBases.length ? (
            <div className="space-y-3">
              {knowledgeBases.map((kb) => (
                <div key={kb.id} className="rounded-xl border border-border-soft bg-surface-2 px-4 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">{kb.name}</span>
                    <Badge>{kb.documentCount} doc(s)</Badge>
                    <Badge variant="info">{kb.chunkCount} chunks</Badge>
                    <span className="ml-auto flex gap-1.5">
                      <Button variant="secondary" size="sm" onClick={() => void loadDocs(kb.id)}>Documents</Button>
                      <Button variant="secondary" size="sm" onClick={() => kbFileRefs.current[kb.id]?.click()}>Upload files</Button>
                      <Button variant="danger" size="sm" onClick={() => void deleteKb(kb)}>Delete</Button>
                    </span>
                  </div>
                  {kb.description ? <p className="text-xs text-text-soft mt-1.5">{kb.description}</p> : null}
                  <input
                    ref={(el) => { kbFileRefs.current[kb.id] = el; }}
                    type="file"
                    multiple
                    accept=".pdf,.docx,.txt,.md,.csv,.tsv,.json,.jsonl,.html,.htm,.xml,.js,.ts,.tsx,.jsx,.py,.yaml,.yml,.toml,.ini,.sql,.log,.css,.scss"
                    className="hidden"
                    aria-label={`Upload documents to ${kb.name}`}
                    onChange={(e) => { if (e.target.files) void uploadDocs(kb.id, e.target.files); e.target.value = ''; }}
                  />
                  {docsByKb[kb.id]?.length ? (
                    <ul className="mt-3 space-y-1.5">
                      {docsByKb[kb.id].map((doc) => (
                        <li key={doc.id} className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2 text-xs">
                          <Icons.File className="w-4 h-4 flex-shrink-0 text-accent-text" />
                          <span className="flex-1 min-w-0 truncate font-medium">{doc.name}</span>
                          <Badge variant={doc.status === 'ready' ? 'success' : doc.status === 'error' ? 'danger' : 'warn'}>{doc.status}</Badge>
                          <span className="text-muted">{doc.chunkCount} chunks</span>
                          {doc.error ? <span className="text-danger truncate max-w-[220px]" title={doc.error}>{doc.error}</span> : null}
                          <Button variant="ghost" size="sm" onClick={() => void deleteDoc(kb.id, doc)}>Delete</Button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No knowledge bases yet. Create one, attach it to an agent, and answers will cite your documents.</p>
          )}
        </Card>
      ) : tab === 'users' ? (
        <Card className="p-5 sm:p-6">
          <div className="card-head">
            <div><h2>Users</h2><p>Workspace members and their roles. Passwords are hashed with scrypt on the server.</p></div>
            <Button onClick={() => setUserModal(true)} leftIcon={<Icons.Plus className="w-4 h-4" />}>Add user</Button>
          </div>
          <div className="space-y-2">
            {users.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center gap-2.5 rounded-xl border border-border-soft bg-surface-2 px-4 py-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-accent/20 text-accent-text text-sm font-bold flex-shrink-0">
                  {(u.name?.trim()?.[0] || '?').toUpperCase()}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block truncate text-sm font-semibold">{u.name}{u.id === user?.id ? <span className="text-muted font-normal"> (you)</span> : null}</span>
                  <span className="block truncate text-xs text-muted">{u.email}</span>
                </span>
                <Badge variant={u.role === 'admin' ? 'success' : 'default'}>{u.isPlatformAdmin ? 'platform admin' : u.role}</Badge>
                <Badge variant={u.active === false ? 'danger' : 'success'}>{u.active === false ? 'disabled' : 'active'}</Badge>
                <span className="flex gap-1.5">
                  <Button variant="secondary" size="sm" onClick={() => void toggleUserActive(u)}>{u.active === false ? 'Enable' : 'Disable'}</Button>
                  {u.id !== user?.id ? <Button variant="danger" size="sm" onClick={() => void deleteUser(u)}>Delete</Button> : null}
                </span>
              </div>
            ))}
            {!users.length ? <p className="text-sm text-muted">No users found.</p> : null}
          </div>
        </Card>
      ) : (
        <div className="grid lg:grid-cols-2 gap-5">
          <Card className="p-5 sm:p-6">
            <div className="card-head">
              <div><h2>Branding</h2><p>App name and tagline shown across the workspace.</p></div>
              <Icons.Spark className="w-5 h-5 text-muted" />
            </div>
            <div className="space-y-4">
              <Input label="App name" value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="PeaceAi" />
              <Input label="Tagline" value={brandTagline} onChange={(e) => setBrandTagline(e.target.value)} placeholder="Create • Code • Learn • Improve" />
              <Input label="Logo text" value={brandLogoText} onChange={(e) => setBrandLogoText(e.target.value)} placeholder="P" helperText="Short monogram used in compact branding." />
              <Button onClick={() => void saveBranding()} isLoading={brandBusy}>Save branding</Button>
            </div>
          </Card>
          <Card className="p-5 sm:p-6">
            <div className="card-head">
              <div><h2>Guest access</h2><p>Free try-before-signup chats against the guest agent.</p></div>
              <Icons.Lock className="w-5 h-5 text-muted" />
            </div>
            <div className="space-y-4">
              <Checkbox label="Allow guest chats" checked={guestEnabled} onChange={(e) => setGuestEnabled(e.target.checked)} />
              <div className="grid grid-cols-2 gap-3">
                <Select label="Limit basis" value={guestBasis} onChange={(e) => setGuestBasis(e.target.value)} options={[
                  { value: 'messages', label: 'Messages' },
                  { value: 'sessions', label: 'Sessions' },
                ]} />
                <Input label="Limit" inputMode="numeric" value={guestLimit} onChange={(e) => setGuestLimit(e.target.value)} />
              </div>
              <Select label="Guest agent" value={guestAgentId} onChange={(e) => setGuestAgentId(e.target.value)}>
                <option value="">Workspace default guest agent</option>
                {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
              <Button onClick={() => void saveGuestAccess()} isLoading={brandBusy}>Save guest access</Button>
            </div>
          </Card>
        </div>
      )}<Modal open={providerModal} onClose={() => setProviderModal(false)} title={editingProvider ? 'Edit provider' : 'Add provider'}
        footer={<><Button variant="secondary" onClick={() => setProviderModal(false)}>Cancel</Button><Button onClick={() => void saveProvider()} isLoading={pBusy}>{editingProvider ? 'Save changes' : 'Create provider'}</Button></>}>
        <div className="space-y-4">
          <Input label="Name" required value={pName} onChange={(e) => setPName(e.target.value)} placeholder="OpenAI — production" />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Kind" value={pKind} onChange={(e) => setPKind(e.target.value)} disabled={Boolean(editingProvider?.isBuiltIn)} options={[
              { value: 'openai', label: 'OpenAI-compatible' },
              { value: 'anthropic', label: 'Anthropic' },
              { value: 'ollama', label: 'Ollama (local)' },
              { value: 'gemini', label: 'Gemini' },
              { value: 'local', label: 'PeaceAi Local (built-in)' },
            ]} />
            <Input label="Default model" value={pModel} onChange={(e) => setPModel(e.target.value)} placeholder="gpt-4o-mini" helperText="Agents can override this." />
          </div>
          <Input label="Base URL" value={pBaseUrl} onChange={(e) => setPBaseUrl(e.target.value)} placeholder="https://api.openai.com/v1" helperText="Leave blank for the provider default." />
          <Input
            label={editingProvider ? 'API key (leave blank to keep current)' : 'API key'}
            type="password"
            autoComplete="off"
            value={pApiKey}
            onChange={(e) => setPApiKey(e.target.value)}
            helperText="Encrypted at rest on the server. Never exposed to browsers except audited reveal."
          />
          <Checkbox label="Enabled" checked={pEnabled} onChange={(e) => setPEnabled(e.target.checked)} />
        </div>
      </Modal>

      <Modal open={agentModal} onClose={() => setAgentModal(false)} title={editingAgent ? 'Edit agent' : 'New agent'} wide
        footer={<><Button variant="secondary" onClick={() => setAgentModal(false)}>Cancel</Button><Button onClick={() => void saveAgent()} isLoading={aBusy}>{editingAgent ? 'Save changes' : 'Create agent'}</Button></>}>
        <div className="space-y-4">
          {!editingAgent ? (
            <Select label="Start from template (optional)" value={aTemplate} onChange={(e) => applyTemplate(e.target.value)}>
              <option value="">Blank agent</option>
              {AGENT_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.icon} {t.name} — {t.description}</option>)}
            </Select>
          ) : null}
          <div className="grid sm:grid-cols-[1fr_90px] gap-3">
            <Input label="Name" required value={aName} onChange={(e) => setAName(e.target.value)} placeholder="Support Desk" />
            <Input label="Icon" value={aIcon} onChange={(e) => setAIcon(e.target.value)} maxLength={2} />
          </div>
          <Input label="Description" value={aDescription} onChange={(e) => setADescription(e.target.value)} placeholder="What this agent is for…" />
          <Textarea label="Persona (system prompt)" value={aPersona} onChange={(e) => setAPersona(e.target.value)} rows={4} />
          <div className="grid sm:grid-cols-2 gap-3">
            <Select label="Provider" value={aProviderId} onChange={(e) => setAProviderId(e.target.value)}>
              <option value="">None (choose a provider first)</option>
              {providerOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
            <Input label="Model" value={aModel} onChange={(e) => setAModel(e.target.value)} placeholder="gpt-4o-mini / llama3.1" helperText="Leave blank to use the provider default." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Temperature" inputMode="decimal" value={aTemp} onChange={(e) => setATemp(e.target.value)} helperText="0–2, lower is more precise." />
            <Input label="Max tokens" inputMode="numeric" value={aMaxTokens} onChange={(e) => setAMaxTokens(e.target.value)} />
          </div>
          <fieldset className="check-group">
            <legend>Sandbox tools</legend>
            <div className="check-grid">
              {TOOL_OPTIONS.map((t) => (
                <Checkbox
                  key={t.value}
                  label={t.label}
                  checked={aTools.includes(t.value)}
                  onChange={(e) => setATools((prev) => (e.target.checked ? [...prev, t.value] : prev.filter((x) => x !== t.value)))}
                />
              ))}
            </div>
            <div className="mt-3">
              <Checkbox label="Require approval before writes/commands" checked={aApproval} onChange={(e) => setAApproval(e.target.checked)} />
            </div>
          </fieldset>
          {knowledgeBases.length ? (
            <fieldset className="check-group">
              <legend>Knowledge bases</legend>
              <div className="check-grid">
                {knowledgeBases.map((kb) => (
                  <Checkbox
                    key={kb.id}
                    label={kb.name}
                    checked={aKbIds.includes(kb.id)}
                    onChange={(e) => setAKbIds((prev) => (e.target.checked ? [...prev, kb.id] : prev.filter((x) => x !== kb.id)))}
                  />
                ))}
              </div>
            </fieldset>
          ) : null}
        </div>
      </Modal>

      <Modal open={kbModal} onClose={() => setKbModal(false)} title="New knowledge base"
        footer={<><Button variant="secondary" onClick={() => setKbModal(false)}>Cancel</Button><Button onClick={() => void createKb()} isLoading={kbBusy}>Create</Button></>}>
        <div className="space-y-4">
          <Input label="Name" required value={kbName} onChange={(e) => setKbName(e.target.value)} placeholder="Product manuals" />
          <Input label="Description" value={kbDesc} onChange={(e) => setKbDesc(e.target.value)} placeholder="What lives here…" />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Embedding provider" value={kbProviderId} onChange={(e) => setKbProviderId(e.target.value)}>
              <option value="">None (keyword fallback)</option>
              {providerOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
            <Input label="Embedding model" value={kbModel} onChange={(e) => setKbModel(e.target.value)} placeholder="text-embedding-3-small" />
          </div>
        </div>
      </Modal>

      <Modal open={userModal} onClose={() => setUserModal(false)} title="Add user"
        footer={<><Button variant="secondary" onClick={() => setUserModal(false)}>Cancel</Button><Button onClick={() => void createUser()} isLoading={uBusy}>Create user</Button></>}>
        <div className="space-y-4">
          <Input label="Full name" required value={uName} onChange={(e) => setUName(e.target.value)} />
          <Input label="Email" type="email" required value={uEmail} onChange={(e) => setUEmail(e.target.value)} />
          <Input label="Temporary password" type="password" required value={uPassword} onChange={(e) => setUPassword(e.target.value)} helperText="At least 8 characters. Share it securely — the user can change it in Settings." />
          <Select label="Role" value={uRole} onChange={(e) => setURole(e.target.value)} options={[
            { value: 'member', label: 'Member' },
            { value: 'admin', label: 'Admin' },
          ]} />
        </div>
      </Modal>

      <Modal open={Boolean(shareTarget)} onClose={() => setShareTarget(null)} title={shareTarget ? `Share “${shareTarget.name}”` : 'Share agent'}
        footer={
          <>
            <Button variant="danger" onClick={() => void disableShare()} isLoading={shareBusy} disabled={!shareTarget?.shareToken}>Disable link</Button>
            <span className="flex-1" />
            <Button variant="secondary" onClick={() => setShareTarget(null)}>Close</Button>
            <Button onClick={() => void saveShare()} isLoading={shareBusy}>Enable / update</Button>
          </>
        }>
        <div className="space-y-4">
          <p className="text-sm text-muted m-0">
            Anyone with this link gets a limited guest chat with this agent — no account needed. Tools stay disabled for guests.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Limit basis" value={shareBasis} onChange={(e) => setShareBasis(e.target.value)} options={[
              { value: 'messages', label: 'Messages' },
              { value: 'sessions', label: 'Sessions' },
            ]} />
            <Input label="Limit" inputMode="numeric" value={shareLimit} onChange={(e) => setShareLimit(e.target.value)} />
          </div>
          {shareUrlResult ? (
            <div>
              <div className="text-xs font-semibold text-text-soft mb-1.5">Public link</div>
              <div className="flex items-center gap-2">
                <input readOnly value={shareUrlResult} className="flex-1 min-w-0 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm" aria-label="Public share link" />
                <Button variant="secondary" size="sm" onClick={() => void navigator.clipboard.writeText(shareUrlResult).then(() => addToast({ type: 'success', message: 'Link copied' }))}>Copy</Button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted">No active link yet — enable one above.</p>
          )}
        </div>
      </Modal>

      <Modal open={Boolean(deleteAgentTarget)} onClose={() => setDeleteAgentTarget(null)} title="Delete agent?"
        footer={<><Button variant="secondary" onClick={() => setDeleteAgentTarget(null)}>Cancel</Button><Button variant="danger" onClick={() => void deleteAgent()}>Delete</Button></>}>
        <p className="text-sm text-text-soft m-0">
          “{deleteAgentTarget?.name}” will be removed. Existing conversations keep their history but can no longer be continued with this agent.
        </p>
      </Modal>
    </div>
  );
}