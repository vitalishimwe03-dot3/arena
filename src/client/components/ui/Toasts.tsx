import { useUIStore } from '../../store/uiStore';
import { Toast } from './index';

export function Toasts() {
  const toasts = useUIStore((s) => s.toasts);
  const removeToast = useUIStore((s) => s.removeToast);
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((toast) => (
        <Toast key={toast.id} type={toast.type} message={toast.message} onDismiss={() => removeToast(toast.id)} />
      ))}
    </div>
  );
}
