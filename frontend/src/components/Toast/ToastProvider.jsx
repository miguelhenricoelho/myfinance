import { useCallback, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, CircleAlert } from 'lucide-react';
import { ToastContext } from './toastContext';
import styles from './Toast.module.css';

/** Avisos rápidos de sucesso ou erro no canto da tela. */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const seq = useRef(0);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (message, tone) => {
      seq.current += 1;
      const id = seq.current;
      setToasts((list) => [...list.slice(-2), { id, message, tone }]);
      setTimeout(() => dismiss(id), 4200);
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({ success: (message) => push(message, 'success'), error: (message) => push(message, 'error') }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div className={styles.stack} role="status" aria-live="polite">
          {toasts.map((t) => (
            <button key={t.id} className={`${styles.toast} ${styles[t.tone]}`} onClick={() => dismiss(t.id)}>
              <span className={styles.icon}>
                {t.tone === 'success' ? <Check size={14} strokeWidth={2.6} /> : <CircleAlert size={15} strokeWidth={2.2} />}
              </span>
              {t.message}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}
