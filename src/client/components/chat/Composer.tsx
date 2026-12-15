// Message composer: multiline input, attachments with previews, voice
// dictation (Web Speech API where supported), mode picker, send/stop.
import * as React from 'react';
import { useChatStore } from '../../store/chatStore';
import { Icons } from '../layout/Icons';
import { AGENT_MODES, type AgentMode } from '../../types/chat';
import { chatApi, ApiError } from '../../lib/api';
import { useUIStore } from '../../store/uiStore';

const MAX_FILES = 5;
const MAX_SIZE = 10 * 1024 * 1024;
const ACCEPTED = '.pdf,.docx,.txt,.md,.csv,.tsv,.json,.jsonl,.html,.htm,.xml,.js,.mjs,.cjs,.ts,.tsx,.jsx,.py,.go,.rs,.java,.c,.h,.cpp,.cs,.rb,.php,.sh,.yaml,.yml,.toml,.ini,.sql,.log,.css,.scss,.markdown';

interface ComposerProps {
  onSend: (text: string) => void;
  onStop: () => void;
  isStreaming: boolean;
  agentHasTools?: boolean;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function Composer({ onSend, onStop, isStreaming, agentHasTools = false }: ComposerProps) {
  const [text, setText] = React.useState('');
  const [uploading, setUploading] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const recognitionRef = React.useRef<{ stop: () => void } | null>(null);

  const draftAttachments = useChatStore((s) => s.draftAttachments);
  const addDraftAttachment = useChatStore((s) => s.addDraftAttachment);
  const removeDraftAttachment = useChatStore((s) => s.removeDraftAttachment);
  const clearDraftAttachments = useChatStore((s) => s.clearDraftAttachments);
  const mode = useChatStore((s) => s.mode);
  const setMode = useChatStore((s) => s.setMode);
  const addToast = useUIStore((s) => s.addToast);

  const speechSupported = typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  React.useEffect(() => () => {
    try { recognitionRef.current?.stop(); } catch { /* noop */ }
  }, []);

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).slice(0, MAX_FILES - draftAttachments.length);
    if (!list.length) {
      addToast({ type: 'error', message: `You can attach up to ${MAX_FILES} files` });
      return;
    }
    const valid = list.filter((f) => f.size <= MAX_SIZE);
    if (valid.length < list.length) {
      addToast({ type: 'error', message: 'Some files exceed the 10 MB limit and were skipped' });
    }
    if (!valid.length) return;
    setUploading(true);
    try {
      const res = await chatApi.uploadAttachments(valid);
      for (const a of res.attachments) addDraftAttachment(a);
      const failed = res.attachments.filter((a) => a.error);
      if (failed.length) {
        addToast({ type: 'error', message: failed.map((f) => `${f.name}: ${f.error}`).join('; ') });
      } else {
        addToast({ type: 'success', message: `${res.attachments.length} file${res.attachments.length === 1 ? '' : 's'} attached` });
      }
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'File upload failed' });
    } finally {
      setUploading(false);
    }
  };

  const toggleVoice = () => {
    if (listening) {
      try { recognitionRef.current?.stop(); } catch { /* noop */ }
      setListening(false);
      return;
    }
    const Ctor = (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!Ctor) {
      addToast({ type: 'info', message: 'Voice input is not supported in this browser' });
      return;
    }
    const rec = new Ctor() as {
      lang: string; interimResults: boolean; continuous: boolean;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void; stop: () => void;
    };
    rec.lang = navigator.language || 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      let transcript = '';
      for (let i = 0; i < e.results.length; i += 1) {
        transcript += e.results[i][0].transcript;
      }
      if (transcript) setText((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onerror = () => { setListening(false); addToast({ type: 'error', message: 'Voice input failed — check microphone permission' }); };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      addToast({ type: 'error', message: 'Could not start voice input' });
    }
  };

  const submit = () => {
    const value = text.trim();
    if (isStreaming || uploading) return;
    if (!value && !draftAttachments.length) return;
    onSend(value);
    setText('');
    clearDraftAttachments();
    textareaRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const canSend = (text.trim().length > 0 || draftAttachments.length > 0) && !isStreaming && !uploading;
  const modes: AgentMode[] = ['ask', 'plan', 'build'];

  return (
    <div
      className={`composer-shell rounded-3xl border bg-surface transition-colors ${dragOver ? 'border-accent bg-accent/5' : 'border-border'}`}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files.length) void uploadFiles(e.dataTransfer.files);
      }}
    >
      {draftAttachments.length ? (
        <div className="flex flex-wrap gap-2 px-3 pt-3">
          {draftAttachments.map((a, i) => (
            <span key={`${a.name}-${i}`} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-surface-2 py-1 pl-3 pr-1.5 text-xs">
              <Icons.File className="w-3.5 h-3.5 flex-shrink-0 text-accent-text" />
              <span className="truncate max-w-[180px]">{a.name}</span>
              {a.error ? <span className="text-danger">· error</span> : null}
              <button
                type="button"
                onClick={() => removeDraftAttachment(i)}
                className="rounded-full p-0.5 text-muted hover:text-text hover:bg-surface-3"
                aria-label={`Remove ${a.name}`}
              >
                <Icons.X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="flex items-end gap-1 px-2 py-2">
        <input
          ref={fileRef}
          type="file"
          multiple
          accept={ACCEPTED}
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void uploadFiles(e.target.files);
            e.target.value = '';
          }}
          aria-label="Attach files"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading || isStreaming}
          className="icon-btn flex-shrink-0 mb-0.5"
          title="Attach files (PDF, DOCX, TXT, CSV, JSON, code…)"
          aria-label="Attach files"
        >
          {uploading ? <span className="animate-spin inline-block"><Icons.Refresh className="w-5 h-5" /></span> : <Icons.Attach className="w-5 h-5" />}
        </button>

        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          placeholder="Message PeaceAi…  (Enter to send, Shift+Enter for a new line)"
          aria-label="Message PeaceAi"
          className="flex-1 min-w-0 resize-none bg-transparent px-2 py-2 text-[15px] leading-relaxed placeholder:text-muted/70 focus:outline-none"
        />

        {speechSupported ? (
          <button
            type="button"
            onClick={toggleVoice}
            className={`icon-btn flex-shrink-0 mb-0.5 ${listening ? '!text-danger bg-danger/10' : ''}`}
            title={listening ? 'Stop voice input' : 'Voice input'}
            aria-label={listening ? 'Stop voice input' : 'Start voice input'}
            aria-pressed={listening}
          >
            <Icons.Mic className="w-5 h-5" />
          </button>
        ) : null}

        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            className="flex-shrink-0 mb-0.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-text text-bg hover:opacity-85 transition-opacity"
            title="Stop generating"
            aria-label="Stop generating"
          >
            <Icons.Square className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={!canSend}
            className="flex-shrink-0 mb-0.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-accent text-white hover:bg-accent/90 transition-colors disabled:opacity-35 disabled:pointer-events-none"
            title="Send message"
            aria-label="Send message"
          >
            <Icons.ArrowUp className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 px-3 pb-2.5">
        <div className="flex items-center gap-1 rounded-full border border-border bg-surface-2 p-0.5" role="radiogroup" aria-label="Assistant mode">
          {modes.map((m) => {
            const cfg = AGENT_MODES[m];
            const disabled = m !== 'ask' && !agentHasTools;
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={disabled}
                onClick={() => setMode(m)}
                title={disabled ? 'This agent has no file/terminal tools enabled' : cfg.description}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  active ? 'bg-accent text-white' : disabled ? 'text-muted/50 cursor-not-allowed' : 'text-text-soft hover:bg-surface-3'
                }`}
              >
                {cfg.label}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] text-muted">
          {draftAttachments.length ? `${draftAttachments.length} attachment${draftAttachments.length === 1 ? '' : 's'} · ` : ''}
          Max 10 MB per file · PDF, DOCX, TXT, CSV, JSON, code & more
        </span>
        <span className="ml-auto hidden md:inline text-[11px] text-muted">{formatSize(0) === '0 B' ? '' : ''}Drag & drop files here</span>
      </div>
    </div>
  );
}