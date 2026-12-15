// Shared auth page shell — consistent with the main app design system.
import * as React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { Icons } from './Icons';
import { useUIStore } from '../../store/uiStore';
import { useAuthStore } from '../../store/authStore';

interface AuthShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);
  const tenant = useAuthStore((s) => s.tenant);
  const appName = tenant?.branding?.appName || 'PeaceAi';

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-bg px-4 py-10 relative">
      <button
        type="button"
        onClick={toggleTheme}
        className="icon-btn absolute right-4 top-4"
        aria-label="Toggle theme"
        title="Toggle theme"
      >
        {theme === 'dark' ? <Icons.Sun className="w-5 h-5" /> : <Icons.Moon className="w-5 h-5" />}
      </button>
      <div className="w-full max-w-md fade-up">
        <div className="mb-6 flex flex-col items-center text-center">
          <BrandLogo size="lg" />
          <div className="mt-3 text-lg font-bold">{appName}</div>
          <p className="text-sm text-muted mt-0.5">Private AI workspace for chat, coding and documents</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-soft">
          <h1 className="text-xl font-bold text-center">{title}</h1>
          {subtitle ? <p className="text-sm text-muted text-center mt-1.5 mb-5">{subtitle}</p> : <div className="mb-5" />}
          {children}
        </div>
        {footer ? <div className="mt-5 text-center text-sm text-muted">{footer}</div> : null}
        <p className="mt-4 text-center text-xs text-muted">
          <Link to="/app/chat" className="hover:underline">Continue as guest</Link>
        </p>
      </div>
    </div>
  );
}

export function OAuthButtons() {
  const [providers, setProviders] = React.useState<{ id: string; name: string }[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const addToast = useUIStore((s) => s.addToast);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { authApi } = await import('../../lib/api');
        const res = await authApi.oauthProviders();
        if (!cancelled) setProviders((res.providers || []).filter((p) => p && p.id));
      } catch { /* OAuth is optional; hide buttons when unconfigured */ }
    })();
    return () => { cancelled = true; };
  }, []);

  if (!providers.length) return null;

  const start = async (id: string) => {
    setError(null);
    try {
      const { authApi } = await import('../../lib/api');
      const res = await authApi.oauthStart(id);
      if (res.authUrl) window.location.href = res.authUrl;
      else throw new Error('No authorization URL returned');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not start sign-in';
      setError(message);
      addToast({ type: 'error', message });
    }
  };

  return (
    <div className="mb-5">
      <div className="space-y-2">
        {providers.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => void start(p.id)}
            className="btn w-full justify-center"
          >
            Continue with {p.name}
          </button>
        ))}
      </div>
      {error ? <p className="mt-2 text-xs text-danger text-center" role="alert">{error}</p> : null}
      <div className="flex items-center gap-3 my-5" aria-hidden="true">
        <span className="h-px flex-1 bg-border-soft" />
        <span className="text-xs text-muted">or continue with email</span>
        <span className="h-px flex-1 bg-border-soft" />
      </div>
    </div>
  );
}