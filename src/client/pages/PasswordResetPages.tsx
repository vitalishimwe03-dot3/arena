// ForgotPasswordPage + ResetPasswordPage — same uniform-response flow as the
// legacy client; tokens arrive via email link (?token=…).
import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useUIStore } from '../store/uiStore';
import { authApi, ApiError } from '../lib/api';
import { AuthShell } from '../components/layout/AuthShell';
import { Input, Button } from '../components/ui/index';

export function ForgotPasswordPage() {
  const addToast = useUIStore((s) => s.addToast);
  const [email, setEmail] = React.useState('');
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
      addToast({ type: 'success', message: 'If an account exists, a reset link has been sent.' });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not request a reset link');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your email and we’ll send you a secure reset link."
      footer={<Link to="/login" className="font-semibold text-accent-text hover:underline">Back to sign in</Link>}
    >
      {sent ? (
        <div className="text-center">
          <div className="alert alert-success !mb-4" role="status">
            <span>If an account exists for <strong>{email}</strong>, a reset link is on its way. Check your inbox (and spam folder).</span>
          </div>
          <Button fullWidth onClick={() => setSent(false)}>Send to a different email</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error ? <div className="alert alert-error !mb-0" role="alert"><span>{error}</span></div> : null}
          <Input label="Email" type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" fullWidth size="lg" isLoading={busy} disabled={!email.trim()}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const addToast = useUIStore((s) => s.addToast);
  const token = params.get('token') || '';
  const [password, setPassword] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) { setError('This reset link is missing its token. Request a new one.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters'); return; }
    if (password !== confirm) { setError('Passwords do not match'); return; }
    setBusy(true);
    try {
      await authApi.resetPassword(token, password);
      addToast({ type: 'success', message: 'Password updated — please sign in' });
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reset your password');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Choose a new password for your PeaceAi account."
      footer={<Link to="/login" className="font-semibold text-accent-text hover:underline">Back to sign in</Link>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error ? <div className="alert alert-error !mb-0" role="alert"><span>{error}</span></div> : null}
        {!token ? (
          <div className="alert alert-error !mb-0" role="alert">
            <span>No reset token found in this link. <Link to="/forgot-password" className="underline font-semibold">Request a new link</Link>.</span>
          </div>
        ) : null}
        <Input label="New password" type="password" autoComplete="new-password" required placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Input label="Confirm new password" type="password" autoComplete="new-password" required placeholder="Repeat your password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <Button type="submit" fullWidth size="lg" isLoading={busy} disabled={!token || !password || !confirm}>
          Update password
        </Button>
      </form>
    </AuthShell>
  );
}