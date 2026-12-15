// Pending tool approvals — write_file / edit_file / run_command need an
// explicit approve or deny before the sandbox executes anything.
import type { PendingTool } from '../../types/chat';
import { Icons } from '../layout/Icons';
import { TOOL_LABELS } from '../../types/tool';

function summarizeArgs(args: Record<string, unknown>) {
  const lines: { key: string; value: string; mono?: boolean }[] = [];
  for (const [key, value] of Object.entries(args || {})) {
    if (key === 'content') {
      lines.push({ key, value: String(value).slice(0, 600), mono: true });
    } else if (Array.isArray(value)) {
      lines.push({ key, value: value.map(String).join(' ') });
    } else if (typeof value === 'object' && value !== null) {
      lines.push({ key, value: JSON.stringify(value).slice(0, 300) });
    } else {
      lines.push({ key, value: String(value).slice(0, 300) });
    }
  }
  return lines;
}

interface Props {
  pending: PendingTool[];
  busyToken: string | null;
  onApprove: (token: string) => void;
  onDeny: (token: string) => void;
}

export function ToolApprovals({ pending, busyToken, onApprove, onDeny }: Props) {
  if (!pending.length) return null;
  return (
    <div className="space-y-2" aria-label="Tool approvals">
      {pending.map((item) => {
        const name = item.toolCall?.name || 'tool';
        const busy = busyToken === item.token;
        return (
          <div key={item.token} className="rounded-2xl border border-warn/40 bg-warn/5 px-4 py-3 fade-up">
            <div className="flex items-start gap-2.5">
              <Icons.Shield className="w-5 h-5 text-warn flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-text m-0">
                  Approval needed: {TOOL_LABELS[name] || name} <span className="font-mono text-xs text-muted">({name})</span>
                </p>
                <div className="mt-2 space-y-1">
                  {summarizeArgs(item.toolCall?.arguments || {}).map((row) => (
                    <div key={row.key} className="text-xs text-text-soft break-words">
                      <span className="font-semibold text-muted">{row.key}:</span>{' '}
                      {row.mono ? (
                        <pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-surface-2 border border-border-soft p-2 font-mono text-[11px] whitespace-pre-wrap">{row.value}</pre>
                      ) : (
                        <span className="font-mono">{row.value}</span>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted mt-2">
                  This runs inside your workspace sandbox. Nothing executes until you approve.
                </p>
                <div className="flex flex-wrap gap-2 mt-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onApprove(item.token)}
                    className="btn btn-sm btn-primary disabled:opacity-50"
                  >
                    {busy ? 'Running…' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onDeny(item.token)}
                    className="btn btn-sm btn-danger disabled:opacity-50"
                  >
                    Deny
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
