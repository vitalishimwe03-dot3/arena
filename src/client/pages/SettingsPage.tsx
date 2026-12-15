// SettingsPage — profile, appearance (synced to account), security, usage.
import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useUIStore, type Density, type Font, type ThemeMode } from '../store/uiStore';
import { authApi, adminApi, meApi, ApiError } from '../lib/api';
import { Button, Input, Select, Card, Badge, Avatar, Skeleton } from '../components/ui/index';
import { Icons } from '../components/layout/Icons';

interface UsageData {
  totals?: { requests?: number; tokens?: number; costUsd?: number; inputTokens?: number; outputTokens?: number };
  byAgent?: Record<string, { requests: number; tokens: number; costUsd: number }>;
  window?: { since?: string | null };
  [key: string]: unknown;
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-base font-semibold mb-1">{title}</h2>
      {hint ? <p className="text-sm text-muted mb-4">{hint}</p> : <div className="mb-2" />}
      {children}
    </Card>
  );
}

export function SettingsPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const tenant = useAuthStore((s) => s.tenant);
  const isGuest = useAuthStore((s) => s.isGuest);
  const setUser = useAuthStore((s) => s.setUser);
  const clearSession = useAuthStore((s) => s.clearSession);
  const theme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);
  const density = useUIStore((s) => s.density);
  const setDensity = useUIStore((s) => s.setDensity);
  const font = useUIStore((s) => s.font);
  const setFont = useUIStore((s) => s.setFont);
  const addToast = useUIStore((s) => s.addToast);

  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [pwBusy, setPwBusy] = React.useState(false);
  const [pwError, setPwError] = React.useState<string | null>(null);
  const [usage, setUsage] = React.useState<UsageData | null>(null);
  const [usageLoading, setUsageLoading] = React.useState(true);
  const [themeBusy, setThemeBusy] = React.useState(false);
  const [feedbackText, setFeedbackText] = React.useState('');
  const [feedbackRating, setFeedbackRating] = React.useState(5);
  const [feedbackBusy, setFeedbackBusy] = React.useState(false);
  const [limits, setLimits] = React.useState<{ monthlyTokens: string; monthlyCost: string }>({ monthlyTokens: '', monthlyCost: '' });
  const [limitsBusy, setLimitsBusy] = React.useState(false);

  const isAdmin = user?.role === 'admin' || user?.isPlatformAdmin;

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = (await meApi.usage()) as UsageData;
        if (!cancelled) setUsage(res);
      } catch { /* usage is informational */ }
      if (!cancelled) setUsageLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  React.useEffect(() => {
    if (tenant?.limits) {
      setLimits({
        monthlyTokens: tenant.limits.monthlyTokens != null ? String(tenant.limits.monthlyTokens) : '',
        monthlyCost: tenant.limits.monthlyCost != null ? String(tenant.limits.monthlyCost) : '',
      });
    }
  }, [tenant?.limits]);

  const applyTheme = async (mode: ThemeMode, nextDensity: Density, nextFont: Font) => {
    setThemeBusy(true);
    setDensity(nextDensity);
    setFont(nextFont);
    setTheme(mode);
    if (!isGuest && user) {
      try {
        const res = await authApi.updateTheme({ mode, density: nextDensity, font: nextFont });
        const updated = (res as { user?: typeof user }).user;
        if (updated) setUser(updated);
        addToast({ type: 'success', message: 'Appearance saved to your account' });
      } catch (err) {
        addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Could not save appearance (saved locally)' });
      }
    } else {
      addToast({ type: 'success', message: 'Appearance updated' });
    }
    setThemeBusy(false);
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (newPassword.length < 8) { setPwError('New password must be at least 8 characters'); return; }
    if (newPassword !== confirmPassword) { setPwError('New passwords do not match'); return; }
    setPwBusy(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      addToast({ type: 'success', message: 'Password changed. Other sessions were signed out.' });
    } catch (err) {
      setPwError(err instanceof ApiError ? err.message : 'Could not change password');
    } finally {
      setPwBusy(false);
    }
  };

  const saveLimits = async () => {
    setLimitsBusy(true);
    try {
      const res = (await adminApi.limits({
        monthlyTokens: limits.monthlyTokens.trim() ? Number(limits.monthlyTokens) : null,
        monthlyCost: limits.monthlyCost.trim() ? Number(limits.monthlyCost) : null,
      })) as { tenant?: typeof tenant };
      if (res.tenant) useAuthStore.getState().setTenant(res.tenant);
      addToast({ type: 'success', message: 'Workspace limits saved' });
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Could not save limits' });
    } finally {
      setLimitsBusy(false);
    }
  };

  const sendFeedback = async () => {
    setFeedbackBusy(true);
    try {
      // General feedback needs a conversation context on the backend;
      // route through the signed-in user's most recent conversation if any.
      const { chatApi } = await import('../lib/api');
      const { conversations } = await chatApi.conversations();
      const first = conversations.find((c) => c.messages?.some((m) => m.role === 'assistant'));
      if (!first) {
        addToast({ type: 'info', message: 'Start a chat first — feedback attaches to a response.' });
        return;
      }
      const assistant = [...first.messages].reverse().find((m) => m.role === 'assistant');
      if (!assistant) throw new Error('No assistant response found yet');
      await meApi.feedback({ rating: feedbackRating, messageId: assistant.id, conversationId: first.id, comment: feedbackText.trim() || undefined });
      addToast({ type: 'success', message: 'Thanks — feedback recorded' });
      setFeedbackText('');
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Feedback failed' });
    } finally {
      setFeedbackBusy(false);
    }
  };

  const logout = async () => {
    try { await authApi.logout(); } catch { /* noop */ }
    clearSession();
    useAuthStore.getState().setLoading(false);
    navigate('/login');
  };

  const totals = usage?.totals;
  const initials = (user?.name?.trim()?.[0] || 'P').toUpperCase();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-8 fade-up">
      <h1 className="text-2xl font-bold">Settings</h1>
      <p className="text-muted text-sm mt-1 mb-6">Manage your account, appearance and workspace usage.</p>

      <div className="space-y-5">
        <Section title="Profile" hint="Your identity in this workspace.">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar src={user?.oauthPicture} text={initials} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold truncate">{user?.name || 'Guest'}</div>
              <div className="text-sm text-muted truncate">{user?.email || 'Guest session'}</div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                <Badge variant={isAdmin ? 'success' : 'default'}>{user?.isPlatformAdmin ? 'Platform admin' : user?.role || 'guest'}</Badge>
                {tenant?.name ? <Badge>{tenant.name} workspace</Badge> : null}
                {user?.oauthProvider ? <Badge variant="info">via {user.oauthProvider}</Badge> : null}
              </div>
            </div>
            {!isGuest ? (
              <Button variant="danger" onClick={() => void logout()} leftIcon={<Icons.Logout className="w-4 h-4" />}>Sign out</Button>
            ) : (
              <Button onClick={() => navigate('/login')}>Sign in</Button>
            )}
          </div>
          <div className="grid sm:grid-cols-2 gap-4 mt-5">
            <Input label="Full name" value={user?.name || ''} disabled helperText="Name changes are handled by your workspace admin." />
            <Input label="Email" type="email" value={user?.email || ''} disabled helperText="Contact your admin to change your email." />
          </div>
        </Section>

        <Section title="Appearance" hint="Applies immediately and is saved to your account when signed in.">
          <div className="grid sm:grid-cols-3 gap-4">
            <Select
              label="Theme"
              value={theme}
              disabled={themeBusy}
              onChange={(e) => void applyTheme(e.target.value as ThemeMode, density, font)}
              options={[
                { value: 'dark', label: 'Dark' },
                { value: 'light', label: 'Light' },
              ]}
            />
            <Select
              label="Density"
              value={density}
              disabled={themeBusy}
              onChange={(e) => void applyTheme(theme, e.target.value as Density, font)}
              options={[
                { value: 'comfortable', label: 'Comfortable' },
                { value: 'compact', label: 'Compact' },
              ]}
            />
            <Select
              label="Font"
              value={font}
              disabled={themeBusy}
              onChange={(e) => void applyTheme(theme, density, e.target.value as Font)}
              options={[
                { value: 'default', label: 'Default sans' },
                { value: 'serif', label: 'Serif' },
                { value: 'mono', label: 'Monospace' },
                { value: 'rounded', label: 'Rounded' },
              ]}
            />
          </div>
          <p className="text-xs text-muted mt-3">Dark: #171717 background · #111111 sidebar · #1E1E1E surface. Light: #FFFFFF · #F7F7F8. Accent #10A37F in both.</p>
        </Section>

        {!isGuest ? (
          <Section title="Security" hint="Changing your password signs out every other session.">
            <form onSubmit={changePassword} className="space-y-4">
              {pwError ? <div className="alert alert-error !mb-0" role="alert"><span>{pwError}</span></div> : null}
              <div className="grid sm:grid-cols-3 gap-4">
                <Input label="Current password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
                <Input label="New password" type="password" autoComplete="new-password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                <Input label="Confirm new password" type="password" autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              </div>
              <div>
                <Button type="submit" isLoading={pwBusy}>Update password</Button>
              </div>
            </form>
          </Section>
        ) : null}

        <Section title="Your usage" hint="Token usage recorded for your account by configured providers.">
          {usageLoading ? (
            <div className="grid grid-cols-3 gap-3" aria-label="Loading usage">
              <Skeleton className="h-20" /><Skeleton className="h-20" /><Skeleton className="h-20" />
            </div>
          ) : totals ? (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-border-soft bg-surface-2 px-4 py-3">
                  <div className="text-[11px] uppercase tracking-wide text-muted font-semibold">Requests</div>
                  <div className="text-xl font-bold mt-0.5">{totals.requests ?? 0}</div>
                </div>
                <div className="rounded-xl border border-border-soft bg-surface-2 px-4 py-3">
                  <div className="text-[11px] uppercase tracking-wide text-muted font-semibold">Tokens</div>
                  <div className="text-xl font-bold mt-0.5">{(totals.tokens ?? ((totals.inputTokens || 0) + (totals.outputTokens || 0))).toLocaleString()}</div>
                </div>
                <div className="rounded-xl border border-border-soft bg-surface-2 px-4 py-3">
                  <div className="text-[11px] uppercase tracking-wide text-muted font-semibold">Est. cost</div>
                  <div className="text-xl font-bold mt-0.5">${(totals.costUsd ?? 0).toFixed(4)}</div>
                </div>
              </div>
              {usage.byAgent && Object.keys(usage.byAgent).length ? (
                <ul className="mt-4 space-y-1.5 text-sm">
                  {Object.entries(usage.byAgent).map(([agentId, row]) => (
                    <li key={agentId} className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2">
                      <span className="truncate text-text-soft font-mono text-xs">{agentId}</span>
                      <span className="text-muted text-xs flex-shrink-0">{row.requests} req · {row.tokens.toLocaleString()} tok</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted mt-3">No agent usage recorded yet.</p>
              )}
            </>
          ) : (
            <p className="text-sm text-muted">Usage data isn’t available for this account yet.</p>
          )}
        </Section>

        {isAdmin ? (
          <Section title="Workspace limits" hint="Monthly caps enforced before each model call (admin only). Leave blank for no cap.">
            <div className="grid sm:grid-cols-2 gap-4">
              <Input label="Monthly token cap" inputMode="numeric" placeholder="e.g. 1000000" value={limits.monthlyTokens} onChange={(e) => setLimits((l) => ({ ...l, monthlyTokens: e.target.value }))} />
              <Input label="Monthly cost cap (USD)" inputMode="decimal" placeholder="e.g. 50" value={limits.monthlyCost} onChange={(e) => setLimits((l) => ({ ...l, monthlyCost: e.target.value }))} />
            </div>
            <div className="mt-4">
              <Button onClick={() => void saveLimits()} isLoading={limitsBusy}>Save limits</Button>
            </div>
          </Section>
        ) : null}

        {!isGuest ? (
          <Section title="Feedback" hint="Rate your most recent response and tell us how PeaceAi did.">
            <div className="flex items-center gap-1.5 mb-3" role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={feedbackRating === n}
                  onClick={() => setFeedbackRating(n)}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-full border text-sm font-bold transition-colors ${feedbackRating === n ? 'bg-accent text-white border-accent' : 'border-border text-text-soft hover:bg-surface-2'}`}
                >
                  {n}
                </button>
              ))}
              <span className="text-xs text-muted ml-2">{feedbackRating <= 2 ? 'Poor' : feedbackRating === 3 ? 'Okay' : 'Great'}</span>
            </div>
            <textarea
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="What worked or didn’t? (optional)"
              className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/25 focus:outline-none resize-y"
              aria-label="Feedback comment"
            />
            <div className="mt-3">
              <Button onClick={() => void sendFeedback()} isLoading={feedbackBusy}>Send feedback</Button>
            </div>
          </Section>
        ) : null}
      </div>
    </div>
  );
}