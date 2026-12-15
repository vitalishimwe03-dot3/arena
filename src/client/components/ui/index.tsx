// Base UI components — theme-token driven, accessible, reusable.
import * as React from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

export function Button({
  className = '', variant = 'primary', size = 'md', isLoading = false,
  leftIcon, rightIcon, fullWidth = false, disabled, children, type = 'button', ...props
}: ButtonProps) {
  const variants: Record<Variant, string> = {
    primary: 'bg-accent text-white hover:bg-accent/90 shadow-soft',
    secondary: 'bg-surface-2 border border-border text-text hover:bg-surface-3',
    danger: 'bg-danger/10 border border-danger/30 text-danger hover:bg-danger/20',
    ghost: 'bg-transparent hover:bg-surface-2 text-text border border-transparent',
  };
  const sizes: Record<Size, string> = {
    sm: 'px-3 py-1.5 text-sm rounded-lg',
    md: 'px-4 py-2 text-sm rounded-xl',
    lg: 'px-6 py-3 text-base rounded-xl',
  };
  return (
    <button
      type={type}
      className={[
        'inline-flex items-center justify-center gap-2 font-medium transition-all duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1',
        'disabled:opacity-50 disabled:pointer-events-none',
        variants[variant], sizes[size], fullWidth ? 'w-full' : '', className,
      ].filter(Boolean).join(' ')}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      ) : leftIcon ? <span className="flex-shrink-0 inline-flex">{leftIcon}</span> : null}
      {children}
      {rightIcon && !isLoading ? <span className="flex-shrink-0 inline-flex">{rightIcon}</span> : null}
    </button>
  );
}

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tooltip?: string;
  isActive?: boolean;
}

export function IconButton({ className = '', tooltip, isActive = false, type = 'button', children, ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      title={tooltip}
      aria-label={tooltip}
      className={[
        'inline-flex items-center justify-center rounded-lg p-2 transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        isActive ? 'bg-accent/15 text-accent-text' : 'text-muted hover:text-text hover:bg-surface-2',
        className,
      ].filter(Boolean).join(' ')}
      {...props}
    >
      {children}
    </button>
  );
}

interface FieldProps {
  label?: string;
  error?: string;
  helperText?: string;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}

export function Field({ label, error, helperText, htmlFor, children, className = '' }: FieldProps) {
  return (
    <div className={`flex flex-col gap-1.5 w-full ${className}`}>
      {label ? (
        <label htmlFor={htmlFor} className="text-xs font-semibold text-text-soft uppercase tracking-wide">
          {label}
        </label>
      ) : null}
      {children}
      {error ? <span className="text-xs text-danger" role="alert">{error}</span> : null}
      {helperText && !error ? <span className="text-xs text-muted">{helperText}</span> : null}
    </div>
  );
}

const inputCls = (error?: string) => [
  'w-full rounded-xl border bg-surface-2 px-3 py-2.5 text-sm text-text placeholder:text-muted/70',
  'focus:border-accent focus:ring-2 focus:ring-accent/25 focus:outline-none transition-colors',
  error ? 'border-danger' : 'border-border',
].join(' ');

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export function Input({ className = '', label, error, helperText, id, ...props }: InputProps) {
  const inputId = id || React.useId();
  return (
    <Field label={label} error={error} helperText={helperText} htmlFor={inputId}>
      <input id={inputId} className={[inputCls(error), className].filter(Boolean).join(' ')} {...props} />
    </Field>
  );
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export function Textarea({ className = '', label, error, helperText, id, ...props }: TextareaProps) {
  const inputId = id || React.useId();
  return (
    <Field label={label} error={error} helperText={helperText} htmlFor={inputId}>
      <textarea id={inputId} className={[inputCls(error), 'resize-y min-h-[84px]', className].filter(Boolean).join(' ')} {...props} />
    </Field>
  );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options?: { value: string; label: string }[];
}

export function Select({ className = '', label, error, options, id, children, ...props }: SelectProps) {
  const inputId = id || React.useId();
  return (
    <Field label={label} error={error} htmlFor={inputId}>
      <select id={inputId} className={[inputCls(error), 'select appearance-none pr-9', className].filter(Boolean).join(' ')} {...props}>
        {options ? options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>) : children}
      </select>
    </Field>
  );
}

export function Checkbox({ className = '', label, id, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const inputId = id || React.useId();
  return (
    <label htmlFor={inputId} className="flex items-center gap-2 cursor-pointer select-none text-sm text-text-soft">
      <input id={inputId} type="checkbox" className="w-4 h-4 rounded accent-accent" {...props} />
      <span>{label}</span>
    </label>
  );
}

export function Card({ className = '', children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`surface border border-border-soft rounded-2xl shadow-soft ${className}`} {...props}>
      {children}
    </div>
  );
}

export function Badge({ className = '', variant = 'default', children }: { variant?: 'default' | 'success' | 'warn' | 'danger' | 'info'; className?: string; children: React.ReactNode }) {
  const variants = {
    default: 'bg-surface-3 text-text-soft border-border',
    success: 'bg-success/10 text-success border-success/30',
    warn: 'bg-warn/10 text-warn border-warn/30',
    danger: 'bg-danger/10 text-danger border-danger/30',
    info: 'bg-info/10 text-info border-info/30',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
}

export function Avatar({ className = '', size = 'md', src, text }: { size?: 'sm' | 'md' | 'lg'; src?: string; text?: string; className?: string }) {
  const sizes = { sm: 'h-7 w-7 text-xs', md: 'h-9 w-9 text-sm', lg: 'h-11 w-11 text-base' };
  return (
    <div className={`flex items-center justify-center rounded-full bg-accent/20 text-accent-text font-bold border border-border overflow-hidden flex-shrink-0 ${sizes[size]} ${className}`}>
      {src ? <img src={src} alt="" className="w-full h-full object-cover" /> : text}
    </div>
  );
}

export function Spinner({ className = '', size = 'md' }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const sizes = { sm: 'w-4 h-4', md: 'w-5 h-5', lg: 'w-8 h-8' };
  return (
    <svg className={`animate-spin ${sizes[size]} ${className}`} fill="none" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export function Separator({ className = '' }: { className?: string }) {
  return <div className={`w-full h-px bg-border-soft ${className}`} role="separator" />;
}

/* ---------------- Modal ---------------- */
interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}

export function Modal({ open, onClose, title, children, footer, wide = false }: ModalProps) {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/55 modal-backdrop" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        className={`relative w-full ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[92vh] flex flex-col bg-surface border border-border rounded-t-2xl sm:rounded-2xl shadow-pop outline-none fade-up`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-soft">
          <h2 className="text-base font-semibold m-0">{title}</h2>
          <IconButton tooltip="Close" onClick={onClose}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </IconButton>
        </div>
        <div className="px-5 py-4 overflow-y-auto">{children}</div>
        {footer ? <div className="px-5 py-4 border-t border-border-soft flex flex-wrap justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  );
}

/* ---------------- Dropdown menu ---------------- */
interface DropdownProps {
  trigger: React.ReactNode;
  children: React.ReactNode;
  align?: 'left' | 'right';
  className?: string;
}

export function Dropdown({ trigger, children, align = 'right', className = '' }: DropdownProps) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <div onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open}>
        {trigger}
      </div>
      {open ? (
        <div
          role="menu"
          className={`menu-pop absolute z-50 top-full mt-2 min-w-[200px] rounded-xl border border-border bg-surface p-1.5 ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          <div onClick={() => setOpen(false)}>{children}</div>
        </div>
      ) : null}
    </div>
  );
}

export function MenuItem({ onClick, icon, danger, children }: { onClick?: () => void; icon?: React.ReactNode; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
        danger ? 'text-danger hover:bg-danger/10' : 'text-text-soft hover:bg-surface-2 hover:text-text'
      }`}
    >
      {icon ? <span className="inline-flex w-4 h-4 flex-shrink-0 items-center justify-center">{icon}</span> : null}
      <span className="flex-1 min-w-0 truncate">{children}</span>
    </button>
  );
}

/* ---------------- Toast ---------------- */
interface ToastProps {
  type: 'success' | 'error' | 'info';
  message: string;
  onDismiss: () => void;
}

export function Toast({ type, message, onDismiss }: ToastProps) {
  const icons = {
    success: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>,
    error: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>,
    info: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
  };
  const tones = {
    success: 'text-success border-success/40',
    error: 'text-danger border-danger/40',
    info: 'text-info border-info/40',
  };
  return (
    <div className={`toast flex items-start gap-3 bg-surface ${tones[type]}`} role="status">
      <div className="flex-shrink-0 mt-0.5">{icons[type]}</div>
      <div className="flex-1 text-sm text-text">{message}</div>
      <button type="button" onClick={onDismiss} aria-label="Dismiss" className="flex-shrink-0 ml-1 p-0.5 text-muted hover:text-text transition-colors">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
    </div>
  );
}

export type { Variant, Size };