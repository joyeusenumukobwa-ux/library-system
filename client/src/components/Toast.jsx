import { createContext, use, useCallback, useEffect, useState } from 'react';

const ToastContext = createContext(() => {});
/** Returns toast(message, kind), where kind is 'success' or 'error'. */
export const useToast = () => use(ToastContext);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const show = useCallback((message, kind = 'success') => setToast({ message, kind }), []);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), toast.kind === 'error' ? 8000 : 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext value={show}>
      {children}
      <div className="toast-area" role="status">
        {toast && (
          <div className={`toast ${toast.kind}`}>
            <span>{toast.message}</span>
            <button type="button" aria-label="Dismiss message" onClick={() => setToast(null)}>×</button>
          </div>
        )}
      </div>
    </ToastContext>
  );
}
