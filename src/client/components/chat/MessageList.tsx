// Message rendering: user bubbles, assistant markdown, tool activity,
// sources, timestamps and per-message actions (copy, feedback, retry).
import * as React from 'react';
import type { Message as MessageT, Source } from '../../types/api';
import { useChatStore } from '../../store/chatStore';
import { useAuthStore } from '../../store/authStore';
import { useUIStore } from '../../store/uiStore';
import { Markdown } from './Markdown';
import { Icons } from '../layout/Icons';
import { TOOL_LABELS } from '../../types/tool';

function formatTime(ts?: string) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function toolLabel(name: string) {
  return TOOL_LABELS[name] || name.replace(/_/g, ' ');
}

function prettyArgs(args: Record<string, unknown> | undefined) {
  if (!args || !Object.keys(args).length) return '';
  const parts: string[] = [];
  for (const [k, v] of Object.entries(args)) {
    const val = typeof v === 'string' ? v : JSON.stringify(v);
    parts.push(`${k}: ${String(val).slice(0, 160)}`);
  }
  return parts.join(' · ');
}

function Sources({ sources }: { sources?: Source[] }) {
  const [open, setOpen] = React.useState(false);
  if (!sources?.length) return null;
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-text transition-colors"
        aria-expanded={open}
      >
        <Icons.Document className="w-3.5 h-3.5" />
        {sources.length} source{sources.length === 1 ? '' : 's'}
        <span className={`inline-block transition-transform ${open ? 'rotate-90' : ''}`}>
          <Icons.Chevron className="w-3 h-3" />
        </span>
      </button>
      {open ? (
        <div className="mt-2 space-y-2">
          {sources.map((s, i) => (
            <div key={`${s.documentId || 'doc'}-${s.chunkIndex}-${i}`} className="rounded-xl border border-border-soft bg-surface-2 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-text truncate">{s.documentName}</span>
                {s.section ? <span className="text-[11px] text-muted truncate">{s.section}</span> : null}
              </div>
              <p className="text-xs text-text-soft mt-1 line-clamp-3 whitespace-pre-wrap">{s.preview || s.text?.slice(0, 400)}</p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

interface MessageRowProps {
  message: MessageT;
  isStreaming?: boolean;
  isLastAssistant?: boolean;
  onRegenerate?: () => void;
  onEditResend?: (content: string) => void;
  onFeedback?: (messageId: string, rating: number) => void;
}

export function MessageRow({ message, isStreaming = false, isLastAssistant = false, onRegenerate, onEditResend, onFeedback }: MessageRowProps) {
  const user = useAuthStore((s) => s.user);
  const setFeedback = useChatStore((s) => s.setFeedback);
  const feedback = useChatStore((s) => s.feedbackByMessage[message.id]);
  const addToast = useUIStore((s) => s.addToast);
  const [copied, setCopied] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(message.content);
  const toolStates = useChatStore((s) => s.toolStates);

  if (message.role === 'tool' || message.role === 'system') return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
      addToast({ type: 'success', message: 'Copied to clipboard' });
    } catch {
      addToast({ type: 'error', message: 'Could not copy to clipboard' });
    }
  };

  const rate = (rating: number) => {
    setFeedback(message.id, rating);
    onFeedback?.(message.id, rating);
    addToast({ type: 'success', message: rating >= 4 ? 'Thanks for the positive feedback' : 'Feedback noted — thank you' });
  };

  if (message.role === 'user') {
    return (
      <div className="msg-row group flex justify-end gap-3 fade-up">
        <div className="max-w-[85%] sm:max-w-[75%] min-w-0">
          {editing ? (
            <div className="rounded-2xl border border-border bg-surface p-3">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                className="w-full bg-transparent text-sm text-text outline-none resize-y"
                autoFocus
                aria-label="Edit message"
              />
              <div className="flex justify-end gap-2 mt-2">
                <button type="button" className="btn btn-sm" onClick={() => setEditing(false)}>Cancel</button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => { setEditing(false); if (draft.trim()) onEditResend?.(draft.trim()); }}
                >
                  Resend
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl bg-surface-2 px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap">
              {message.content}
            </div>
          )}
          <div className="flex items-center justify-end gap-1 mt-1 text-[11px] text-muted">
            <span>{formatTime(message.ts)}</span>
            {!editing ? (
              <>
                <button type="button" onClick={() => { setDraft(message.content); setEditing(true); }} className="icon-btn icon-btn-sm opacity-0 group-hover:opacity-100 focus:opacity-100" title="Edit and resend" aria-label="Edit and resend">
                  <Icons.Edit className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={copy} className="icon-btn icon-btn-sm opacity-0 group-hover:opacity-100 focus:opacity-100" title="Copy" aria-label="Copy message">
                  {copied ? <Icons.Check className="w-3.5 h-3.5 text-success" /> : <Icons.Copy className="w-3.5 h-3.5" />}
                </button>
              </>
            ) : null}
          </div>
        </div>
        <div className="hidden sm:flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-accent/20 text-accent-text text-xs font-bold" aria-hidden="true">
          {(user?.name?.trim()?.[0] || 'Y').toUpperCase()}
        </div>
      </div>
    );
  }

  // Assistant
  const toolCalls = message.toolCalls || [];
  return (
    <div className="msg-row group fade-up">
      <div className="flex gap-3">
        <div className="hidden sm:flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-accent text-white mt-0.5" aria-hidden="true">
          <Icons.Spark className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          {toolCalls.length ? (
            <div className="mb-3 space-y-1.5">
              {toolCalls.map((call) => {
                const st = toolStates[call.id];
                const status = st?.status || 'done';
                let tone = 'text-muted';
                let label = toolLabel(call.name);
                if (status === 'pending') { label = `${label} — awaiting approval`; tone = 'text-warn'; }
                else if (status === 'denied') { label = `${label} — denied`; tone = 'text-danger'; }
                else if (status === 'error') { label = `${label} — failed`; tone = 'text-danger'; }
                else if (status === 'running' || status === 'submitted') { label = `${label} — running`; tone = 'text-info'; }
                const detail = prettyArgs(call.arguments);
                return (
                  <div key={call.id} className="flex items-start gap-2 rounded-xl border border-border-soft bg-surface-2 px-3 py-2 text-xs">
                    <Icons.Wrench className={`w-3.5 h-3.5 mt-0.5 flex-shrink-0 ${tone}`} />
                    <div className="min-w-0">
                      <span className={`font-semibold ${tone}`}>{label}</span>
                      {detail ? <span className="text-muted break-words"> — {detail}</span> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          {message.content ? (
            <Markdown content={message.content} className={isStreaming ? 'typing-cursor' : ''} />
          ) : isStreaming ? (
            <div className="flex items-center gap-2 text-muted text-sm py-1" aria-label="Generating response">
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-2 w-2 rounded-full bg-accent animate-pulse" style={{ animationDelay: `${i * 180}ms` }} />
                ))}
              </span>
              <span>Thinking…</span>
            </div>
          ) : null}

          <Sources sources={message.sources} />

          {!isStreaming && message.content ? (
            <div className="flex flex-wrap items-center gap-1 mt-3">
              <span className="text-[11px] text-muted mr-1">{formatTime(message.ts)}{message.cached ? ' · cached' : ''}</span>
              <button type="button" onClick={copy} className="icon-btn icon-btn-sm" title="Copy response" aria-label="Copy response">
                {copied ? <Icons.Check className="w-4 h-4 text-success" /> : <Icons.Copy className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => rate(5)}
                className={`icon-btn icon-btn-sm ${feedback === 5 ? 'text-success' : ''}`}
                title="Good response"
                aria-label="Rate positively"
                aria-pressed={feedback === 5}
              >
                <Icons.ThumbsUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => rate(1)}
                className={`icon-btn icon-btn-sm ${feedback === 1 ? 'text-danger' : ''}`}
                title="Bad response"
                aria-label="Rate negatively"
                aria-pressed={feedback === 1}
              >
                <Icons.ThumbsDown className="w-4 h-4" />
              </button>
              {isLastAssistant && onRegenerate ? (
                <button type="button" onClick={onRegenerate} className="icon-btn icon-btn-sm" title="Regenerate response" aria-label="Regenerate response">
                  <Icons.Refresh className="w-4 h-4" />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}