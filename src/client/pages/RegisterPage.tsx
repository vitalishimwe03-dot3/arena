// RegisterPage — creates a user + workspace (first account becomes admin).
import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';
import { authApi, ApiError } from '../lib/api';
import { AuthShell, OAuthButtons } from '../components/layout/AuthShell';
import { Input, Button } from '../components/ui/index';

export function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const addToast = useUIStore((s) => s.addToast);
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [tenantName, setTenantName] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setBusy(true);
    try {
      const { user, tenant } = await authApi.register({
        email: email.trim(),
        password,
        name: name.trim(),
        tenantName: tenantName.trim(),
      });
      setSession(user, tenant);
      addToast({ type: 'success', message: 'Account created — welcome to PeaceAi' });
      navigate('/app/chat', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your PeaceAi account"
      subtitle="Join your workspace to start building with AI."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-accent-text hover:underline">Sign in</Link></>}
    >
      <OAuthButtons />
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error ? (
          <div className="alert alert-error !mb-0" role="alert"><span>{error}</span></div>
        ) : null}
        <Input label="Full name" autoComplete="name" required placeholder="Jane Doe" value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="Email" type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          placeholder="At least 8 characters"
          helperText="Use a strong password you don’t reuse elsewhere."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Input label="Workspace name" required placeholder="My Team" helperText="Your private workspace for chats, agents and documents." value={tenantName} onChange={(e) => setTenantName(e.target.value)} />
        <Button type="submit" fullWidth size="lg" isLoading={busy} disabled={!name.trim() || !email.trim() || !password || !tenantName.trim()}>
          Create account
        </Button>
        <p className="text-[11px] text-muted text-center leading-relaxed">
          By creating an account you agree that your chats are stored in your workspace database and processed by the AI providers your admin configured.
        </p>
      </form>
    </AuthShell>
  );
}