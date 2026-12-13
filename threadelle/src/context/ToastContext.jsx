import { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext(null);

// Small messages at the bottom of the screen (we never use alert).
// Usage:  const toast = useToast();
//         toast('Saved.');                               // green
//         toast('Something failed.', 'error');           // red
//         toast('Deleted.', 'info', () => undoIt());     // with an Undo button
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const removeToast = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message, type = 'success', undo) => {
      const id = nextId.current++;
      setToasts((list) => [...list, { id, message, type, undo }]);
      setTimeout(() => removeToast(id), undo ? 7000 : 3600); // more time when there is an Undo
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div id="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={'toast ' + t.type}>
            {t.message}
            {t.undo && (
              <button
                className="btn ghost s"
                style={{ marginLeft: '0.8rem' }}
                onClick={() => {
                  t.undo();
                  removeToast(t.id);
                }}
              >
                Undo
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  return useContext(ToastContext);
}
