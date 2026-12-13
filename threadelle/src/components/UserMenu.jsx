import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { initialsOf } from '../utils/format';

// The round button on the right of the top bar. It opens a small list with
// the person's name and email, My account and Sign out.
export default function UserMenu({ user, onAccount, accountActive, onSignOut }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const button = useRef(null);

  // close when clicking somewhere else, tabbing away or pressing Escape
  useEffect(() => {
    if (!open) return undefined;
    function outside(e) {
      if (!box.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current.focus();
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function choose(action) {
    setOpen(false);
    button.current.focus(); // popups give the focus back to this button
    action();
  }

  return (
    <div className="usermenu" ref={box}>
      <button ref={button} type="button" className="usermenu-btn" aria-expanded={open} aria-label={'Account menu of ' + user.name} onClick={() => setOpen(!open)}>
        <span className="avatar" aria-hidden="true">
          {initialsOf(user.name)}
        </span>
        <span className="usermenu-name">{user.first_name || user.name}</span>
        <Icon name="chevron" />
      </button>

      {open && (
        <div className="usermenu-list">
          <div className="usermenu-head">
            <strong>{user.name}</strong>
            <span className="mute sm">{user.email}</span>
          </div>
          <button type="button" aria-current={accountActive ? 'page' : undefined} onClick={() => choose(onAccount)}>
            <Icon name="user" size={18} /> My account
          </button>
          <button type="button" onClick={() => choose(onSignOut)}>
            <Icon name="signout" size={18} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
