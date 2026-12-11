// Base UI Components
import * as React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'link';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

export function Button({
  className = '',
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary: 'bg-gradient-to-r from-purple-600 via-violet-600 to-cyan-500 text-white shadow-lg shadow-purple-500/20',
    secondary: 'bg-surface-2 border border-border text-text hover:bg-surface-3',
    danger: 'bg-danger/10 border border-danger/30 text-danger hover:bg-danger/20',
    ghost: 'bg-transparent hover:bg-surface-2 text-text',
    link: 'bg-transparent text-accent-text underline-offset-4 hover:underline',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-sm',
    lg: 'px-6 py-3 text-base',
  };

  return (
    <button
      className={[
        'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none',
        variants[variant],
        sizes[size],
        fullWidth ? 'w-full' : '',
        className,
      ].filter(Boolean).join(' ')}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading && (
        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      )}
      {leftIcon && !isLoading && <span className="flex-shrink-0">{leftIcon}</span>}
      {children}
      {rightIcon && !isLoading && <span className="flex-shrink-0">{rightIcon}</span>}
    </button>
  );
}

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isActive?: boolean;
  tooltip?: string;
}

export function IconButton({
  className = '',
  variant = 'ghost',
  size = 'md',
  isActive = false,
  tooltip,
  children,
  ...props
}: IconButtonProps) {
  const sizes = {
    sm: 'p-1.5',
    md: 'p-2',
    lg: 'p-2.5',
  };

  return (
    <button
      className={[
        'inline-flex items-center justify-center rounded-md transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1',
        variant === 'ghost' ? 'hover:bg-surface-2' : 'bg-surface-2 border border-border',
        isActive ? 'bg-accent/10 text-accent' : '',
        sizes[size],
        className,
      ].filter(Boolean).join(' ')}
      {...props}
      title={tooltip}
    >
      {children}
    </button>
  );
}

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export function Input({ className = '', label, error, helperText, id, ...props }: InputProps) {
  const inputId = id || `input-${Math.random().toString(36).slice(2, 9)}`;

  return (
    <div className="flex flex-col gap-2 w-full">
      {label && (
        <label htmlFor={inputId} className="text-xs font-semibold text-text-soft uppercase tracking-wider mb-1">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={[
          'w-full px-3 py-2 rounded-sm border border-border bg-surface-2 text-text focus:border-accent focus:ring-1 focus:ring-accent transition-colors duration-200',
          error ? 'border-danger focus:ring-danger' : '',
          className,
        ].filter(Boolean).join(' ')}
        {...props}
      />
      {error && <span className="text-xs text-danger">{error}</span>}
      {helperText && <span className="text-xs text-muted">{helperText}</span>}
    </div>
  );
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export function Textarea({ className = '', label, error, helperText, id, ...props }: TextareaProps) {
  const textareaId = id || `textarea-${Math.random().toString(36).slice(2, 9)}`;

  return (
    <div className="flex flex-col gap-2 w-full">
      {label && (
        <label htmlFor={textareaId} className="text-xs font-semibold text-text-soft uppercase tracking-wider mb-1">
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        className={[
          'w-full px-3 py-2 rounded-sm border border-border bg-surface-2 text-text focus:border-accent focus:ring-1 focus:ring-accent transition-colors duration-200 resize-none',
          error ? 'border-danger focus:ring-danger' : '',
          className,
        ].filter(Boolean).join(' ')}
        {...props}
      />
      {error && <span className="text-xs text-danger">{error}</span>}
      {helperText && <span className="text-xs text-muted">{helperText}</span>}
    </div>
  );
}

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export function Card({ className = '', padding = 'md', children, ...props }: CardProps) {
  const paddings = {
    none: '',
    sm: 'p-4',
    md: 'p-6',
    lg: 'p-8',
  };

  return (
    <div
      className={[
        'surface border border-border rounded-xl shadow-soft',
        paddings[padding],
        className,
      ].filter(Boolean).join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warn' | 'danger' | 'info';
}

export function Badge({ className = '', variant = 'default', children, ...props }: BadgeProps) {
  const variants = {
    default: 'bg-surface-3 text-text-soft',
    success: 'bg-success/10 text-success border border-success/20',
    warn: 'bg-warn/10 text-warn border border-warn/20',
    danger: 'bg-danger/10 text-danger border border-danger/20',
    info: 'bg-info/10 text-info border border-info/20',
  };

  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border',
        variants[variant],
        className,
      ].filter(Boolean).join(' ')}
      {...props}
    >
      {children}
    </span>
  );
}

interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg';
  src?: string;
  text?: string;
}

export function Avatar({ className = '', size = 'md', src, text, ...props }: AvatarProps) {
  const sizes = { sm: 'h-6 w-6 text-xs', md: 'h-8 w-8 text-sm', lg: 'h-10 w-10 text-base' };

  return (
    <div
      className={[
        'flex items-center justify-center rounded-full bg-accent/20 text-accent-contrast font-bold border border-border',
        sizes[size],
        className,
      ].filter(Boolean).join(' ')}
      {...props}
    >
      {src ? <img src={src} alt="" className="w-full h-full object-cover rounded-full" /> : text}
    </div>
  );
}

interface SpinnerProps extends React.SVGProps<SVGSVGElement> {
  size?: 'sm' | 'md' | 'lg';
}

export function Spinner({ className = '', size = 'md', ...props }: SpinnerProps) {
  const sizes = { sm: 'w-4 h-4', md: 'w-6 h-6', lg: 'w-8 h-8' };

  return (
    <svg
      className={['animate-spin', sizes[size], className].filter(Boolean).join(' ')}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      {...props}
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
  );
}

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

  const colors = {
    success: 'text-success border border-success/20 bg-success/5',
    error: 'text-danger border border-danger/20 bg-danger/5',
    info: 'text-info border border-info/20 bg-info/5',
  };

  return (
    <div className="flex items-start gap-3 px-4 py-3 rounded-sm border shadow-lg animate-in slide-in-from-right duration-200">
      <div className="flex-shrink-0 mt-0.5">{icons[type]}</div>
      <div className="flex-1 text-sm">{message}</div>
      <button
        onClick={onDismiss}
        className="flex-shrink-0 ml-2 p-1 text-muted hover:text-text transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: { value: string; label: string }[];
  error?: string;
}

export function Select({ className = '', label, options, error, id, ...props }: SelectProps) {
  const selectId = id || `select-${Math.random().toString(36).slice(2, 9)}`;

  return (
    <div className="flex flex-col gap-2 w-full">
      {label && (
        <label htmlFor={selectId} className="text-xs font-semibold text-text-soft uppercase tracking-wider mb-1">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={[
          'w-full px-3 py-2 rounded-sm border border-border bg-surface-2 text-text focus:border-accent focus:ring-1 focus:ring-accent transition-colors duration-200 appearance-none',
          error ? 'border-danger' : '',
          className,
        ].filter(Boolean).join(' ')}
        {...props}
      >
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function Checkbox({ className = '', label, error, id, ...props }: CheckboxProps) {
  const checkboxId = id || `checkbox-${Math.random().toString(36).slice(2, 9)}`;

  return (
    <label className="flex items-center gap-2 cursor-pointer select-none">
      <input
        id={checkboxId}
        type="checkbox"
        className={[
          'w-4 h-4 rounded border border-border bg-surface-2 text-accent focus:ring-accent accent-accent',
          error ? 'border-danger' : '',
        ].filter(Boolean).join(' ')}
        {...props}
      />
      <span className="text-sm">{label}</span>
    </label>
  );
}

export function ScrollArea({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={['overflow-y-auto scrollbar-thin', className].filter(Boolean).join(' ')}>
      {children}
    </div>
  );
}

export function Separator({ className = '', orientation = 'horizontal' }: { className?: string; orientation?: 'horizontal' | 'vertical' }) {
  return (
    <div className={[
      orientation === 'vertical' ? 'h-full w-px bg-border-soft' : 'w-full h-px bg-border-soft',
      className,
    ].filter(Boolean).join(' ')}>
    </div>
  );
}