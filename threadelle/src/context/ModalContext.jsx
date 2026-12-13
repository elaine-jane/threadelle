import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import '../styles/popup.css';

const ModalContext = createContext(null);

// Popup windows (we never use confirm or alert).
// Usage:
//   const modal = useModal();
//   modal.open({
//     title: 'Delete this design?',
//     body: <p>This can’t be undone.</p>,       // any JSX, inputs need a name="..."
//     ok: 'Delete', no: 'Keep it', danger: true,   // no: null = only one button
//     wide: true,                                  // a bigger popup (for pictures)
//     onOk(values) {                            // values = what was typed in the inputs
//       return 'Some error text';               // returning text shows it inside the popup
//     },                                        // returning nothing closes the popup
//   });
export function ModalProvider({ children }) {
  const [options, setOptions] = useState(null);
  const open = useCallback((newOptions) => setOptions(newOptions), []);

  // If the page changes while a popup is open (browser Back or Forward, signing out...),
  // close the popup. Otherwise its dark background would stay on the new page.
  const { pathname } = useLocation();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOptions(null);
  }

  const close = useCallback(() => setOptions(null), []);

  return (
    <ModalContext.Provider value={{ open, close }}>
      {children}
      {options && <ModalView options={options} onClose={close} />}
    </ModalContext.Provider>
  );
}

function ModalView({ options, onClose }) {
  const formRef = useRef(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Move focus into the popup, and give it back when the popup closes
  useEffect(() => {
    const before = document.activeElement;
    const form = formRef.current;
    (form.querySelector('select, input, textarea') || form.querySelector('button')).focus();
    return () => {
      if (before && before.focus) before.focus();
    };
  }, []);

  function handleKeyDown(event) {
    if (event.key === 'Escape') onClose();

    // keep Tab inside the popup
    if (event.key === 'Tab') {
      const items = Array.from(formRef.current.querySelectorAll('button, input, select, textarea')).filter((i) => !i.disabled);
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setError('');

    // check the required fields
    const form = formRef.current;
    let missing = false;
    form.querySelectorAll('[required]').forEach((input) => {
      const empty = !String(input.value).trim();
      input.classList.toggle('invalid', empty);
      if (empty) missing = true;
    });
    if (missing) return;

    setBusy(true);
    try {
      const result = await options.onOk(Object.fromEntries(new FormData(form)));
      if (typeof result === 'string') setError(result); // show the message and stay open
      else if (result !== false) onClose();
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    }
    setBusy(false);
  }

  return (
    <div className="ov popup-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()} onKeyDown={handleKeyDown}>
      <form ref={formRef} className="modal popup-card" style={options.wide ? { width: 'min(760px, 100%)' } : undefined} role="dialog" aria-modal="true" aria-label={options.title} noValidate onSubmit={handleSubmit}>
        <h2>{options.title}</h2>
        <div>{options.body}</div>
        {error && (
          <div className="note bad" role="alert">
            {error}
          </div>
        )}
        <div className="acts">
          {options.no !== null && (
            <button type="button" className="btn ghost" onClick={onClose}>
              {options.no || 'Cancel'}
            </button>
          )}
          <button className={'btn ' + (options.danger ? 'danger' : '')} disabled={busy}>
            {busy ? 'Please wait…' : options.ok || 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useModal() {
  return useContext(ModalContext);
}
