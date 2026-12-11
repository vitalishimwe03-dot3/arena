// LoginPage - Login screen

export function LoginPage() {
  return (
    <div className="flex h-full items-center justify-center p-4">
      <div className="max-w-md w-full surface border border-border rounded-xl shadow-soft p-8">
        <h2 className="text-2xl font-bold text-text mb-6 text-center">Sign in to PeaceAI</h2>
        <div className="text-muted text-sm text-center mb-6">Welcome back. Please sign in to your workspace.</div>
        <form className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-text-soft mb-1">Email</label>
            <input type="email" className="w-full px-3 py-2 rounded-sm border border-border bg-surface-2 text-text focus:border-accent" placeholder="you@example.com" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-text-soft mb-1">Password</label>
            <input type="password" className="w-full px-3 py-2 rounded-sm border border-border bg-surface-2 text-text focus:border-accent" placeholder="••••••••" />
          </div>
          <button type="submit" className="w-full bg-gradient-to-r from-purple-600 to-cyan-500 text-white py-2 rounded-sm font-medium hover:opacity-90 transition-colors">
            Sign in
          </button>
        </form>
        <p className="text-center text-xs text-muted mt-4">Don't have an account? <button type="button" className="text-accent-text underline">Create one</button></p>
      </div>
    </div>
  );
}