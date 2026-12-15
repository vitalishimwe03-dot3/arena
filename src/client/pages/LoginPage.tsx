// LoginPage — email/password + configured OAuth providers.
import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';
import { authApi, ApiError } from '../lib/api';
import { AuthShell, OAuthButtons } from '../components/layout/AuthShell';
import { Input, Button } from '../components/ui/index';

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const setTheme = useUIStore((s) => s.setTheme);
  const addToast = useUIStore((s) => s.addToast);
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { user, tenant } = await authApi.login({ email: email.trim(), password });
      setSession(user, tenant);
      if (user.theme?.mode) setTheme(user.theme.mode);
      addToast({ type: 'success', message: `Welcome back, ${user.name.split(' ')[0]}` });
      navigate('/app/chat', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Sign in to PeaceAi"
      subtitle="Welcome back. Please sign in to your workspace."
      footer={<>Don’t have an account? <Link to="/register" className="font-semibold text-accent-text hover:underline">Create one</Link></>}
    >
      <OAuthButtons />
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error ? (
          <div className="alert alert-error !mb-0" role="alert"><span>{error}</span></div>
        ) : null}
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-xs text-accent-text hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" fullWidth size="lg" isLoading={busy} disabled={!email.trim() || !password}>
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
}