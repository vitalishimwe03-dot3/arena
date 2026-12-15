// SharePage — public, token-scoped guest chat with a shared agent.
// Streams through POST /api/share/:token/chat/stream (backend-enforced limits).
import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useUIStore } from '../store/uiStore';
import { shareApi, ApiError } from '../lib/api';
import { Markdown } from '../components/chat/Markdown';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Icons } from '../components/layout/Icons';
import { Skeleton } from '../components/ui/index';
import { Toasts } from '../components/ui/Toasts';

interface PublicAgent {
  id: string;
  name: string;
  description: string;
  icon: string;
  tenant: { name: string; appName: string; tagline?: string };
  limits: { basis: string; limit: number };
}

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export function SharePage() {
  const { token } = useParams<{ token: string }>();
  const addToast = useUIStore((s) => s.addToast);
  const [agent, setAgent] = React.useState<PublicAgent | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [notFound, setNotFound] = React.useState(false);
  const [remaining, setRemaining] = React.useState<number | null>(null);
  const [messages, setMessages] = React.useState<ChatMsg[]>([]);
  const [input, setInput] = React.useState('');
  const [streaming, setStreaming] = React.useState(false);
  const abortRef = React.useRef<AbortController | null>(null);
  const sessionStarted = React.useRef(false);

  React.useEffect(() => {
    if (!token) { setNotFound(true); setLoading(false); return; }
    let cancelled = false;
    (async () => {
      try {
        const info = (await shareApi.info(token)) as { agent: PublicAgent };
        if (cancelled) return;
        setAgent(info.agent);
        try {
          const session = (await shareApi.session(token)) as { remaining?: { remaining: number } };
          if (!cancelled && session.remaining) setRemaining(session.remaining.remaining);
          sessionStarted.current = true;
        } catch { /* chat will surface errors */ }
      } catch {
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  const send = async () => {
    const text = input.trim();
    if (!text || streaming || !token) return;
    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: 'user', content: text };
    const assistantMsg: ChatMsg = { id: `a-${Date.now()}`, role: 'assistant', content: '' };
    setMessages((m) => [...m, userMsg, assistantMsg]);
    setInput('');
    setStreaming(true);
    const abort = new AbortController();
    abortRef.current = abort;
    let acc = '';
    let streamError: string | null = null;
    try {
      await shareApi.stream(token, text, {
        onDelta: (d) => {
          acc += d.text || '';
          setMessages((m) => m.map((x) => (x.id === assistantMsg.id ? { ...x, content: acc } : x)));
        },
        onDone: (d) => {
          const data = d as { remaining?: { remaining: number } };
          if (data.remaining) setRemaining(data.remaining.remaining);
        },
        onError: (d) => { streamError = d.message || 'Something went wrong'; },
      }, abort.signal);
      if (streamError) throw new Error(streamError);
      if (!acc) {
        setMessages((m) => m.map((x) => (x.id === assistantMsg.id ? { ...x, content: '_(no response)_' } : x)));
      }
    } catch (err) {
      const aborted = abort.signal.aborted || (err instanceof DOMException && err.name === 'AbortError');
      const message = aborted ? 'Generation stopped.' : err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Request failed';
      if (aborted) {
        setMessages((m) => m.map((x) => (x.id === assistantMsg.id ? { ...x, content: acc || '_(stopped)_' } : x)));
      } else {
        addToast({ type: 'error', message });
        setMessages((m) => m.map((x) => (x.id === assistantMsg.id ? { ...x, content: `⚠️ ${message}` } : x)));
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-bg px-4 py-10">
        <div className="mx-auto max-w-3xl space-y-4">
          <Skeleton className="h-10 w-64 mx-auto" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-16 w-3/4 ml-auto" />
        </div>
        <Toasts />
      </div>
    );
  }

  if (notFound || !agent) {
    return (
      <div className="min-h-[100dvh] bg-bg flex items-center justify-center px-4">
        <div className="text-center max-w-md fade-up">
          <BrandLogo size="lg" className="mx-auto mb-4" />
          <h1 className="text-xl font-bold">This link isn’t active</h1>
          <p className="text-sm text-muted mt-2">
            The shared agent may have been unpublished or the link is wrong. Ask the owner for a fresh link, or open PeaceAi directly.
          </p>
          <Link to="/app/chat" className="btn btn-primary mt-5 inline-flex">Open PeaceAi</Link>
        </div>
        <Toasts />
      </div>
    );
  }

  const exhausted = remaining != null && remaining <= 0;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-bg">
      <header className="sticky top-0 z-10 border-b border-border-soft bg-bg/85 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <BrandLogo size="sm" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">{agent.name}</div>
            <div className="truncate text-xs text-muted">
              Shared by {agent.tenant.appName || agent.tenant.name}
              {remaining != null ? ` · ${remaining} free message${remaining === 1 ? '' : 's'} left` : ''}
            </div>
          </div>
          <Link to="/app/chat" className="btn btn-sm">Open PeaceAi</Link>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-4 py-6">
          {messages.length === 0 ? (
            <div className="text-center py-12 fade-up">
              <div className="text-4xl mb-3" aria-hidden="true">{agent.icon || '✨'}</div>
              <h1 className="text-2xl font-bold">{agent.name}</h1>
              {agent.description ? <p className="text-muted text-sm mt-2 max-w-lg mx-auto">{agent.description}</p> : null}
              <p className="text-xs text-muted mt-3">This is a public preview — {agent.limits.limit} {agent.limits.basis === 'sessions' ? 'session(s)' : 'message(s)'} free. Sign up in PeaceAi for full access.</p>
              <div className="flex flex-wrap justify-center gap-2 mt-5">
                {['What can you do?', 'Give me a quick summary'].map((s) => (
                  <button key={s} type="button" disabled={streaming || exhausted} onClick={() => setInput(s)} className="suggestion-card rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs disabled:opacity-50">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((m) => (
                m.role === 'user' ? (
                  <div key={m.id} className="flex justify-end fade-up">
                    <div className="max-w-[85%] rounded-3xl bg-surface-2 px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap">{m.content}</div>
                  </div>
                ) : (
                  <div key={m.id} className="fade-up">
                    <Markdown content={m.content} className={streaming && m.id === messages[messages.length - 1].id ? 'typing-cursor' : ''} />
                  </div>
                )
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="border-t border-border-soft">
        <div className="mx-auto max-w-3xl px-3 sm:px-4 py-3">
          {exhausted ? (
            <div className="rounded-2xl border border-warn/40 bg-warn/5 px-4 py-3 text-center text-sm" role="alert">
              The free preview for this link has ended.{' '}
              <Link to="/register" className="font-semibold text-accent-text hover:underline">Create a free PeaceAi account</Link>{' '}
              to keep chatting.
            </div>
          ) : (
            <div className="composer-shell rounded-3xl border border-border bg-surface">
              <div className="flex items-end gap-1 px-2 py-2">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
                  rows={1}
                  placeholder={`Message ${agent.name}…`}
                  aria-label={`Message ${agent.name}`}
                  className="flex-1 min-w-0 resize-none bg-transparent px-2 py-2 text-[15px] placeholder:text-muted/70 focus:outline-none"
                />
                {streaming ? (
                  <button type="button" onClick={() => abortRef.current?.abort()} className="flex-shrink-0 mb-0.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-text text-bg" title="Stop" aria-label="Stop generating">
                    <Icons.Square className="w-4 h-4" />
                  </button>
                ) : (
                  <button type="button" onClick={() => void send()} disabled={!input.trim()} className="flex-shrink-0 mb-0.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-accent text-white disabled:opacity-35 disabled:pointer-events-none" title="Send" aria-label="Send message">
                    <Icons.ArrowUp className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          )}
          <p className="mt-2 text-center text-[11px] text-muted">
            Public guest chat · tools are disabled · <Link to="/register" className="text-accent-text hover:underline">Get your own PeaceAi workspace</Link>
          </p>
        </div>
      </footer>
      <Toasts />
    </div>
  );
}
