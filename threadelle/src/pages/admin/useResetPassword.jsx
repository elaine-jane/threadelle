import { useAdminData } from '../../context/AdminDataContext';
import { useModal } from '../../context/ModalContext';
import { useToast } from '../../context/ToastContext';

// A temporary password that is easy to read out loud (no 0/O or 1/l mix-ups)
function suggestPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const pick = new Uint32Array(10);
  crypto.getRandomValues(pick);
  return Array.from(pick, (n) => letters[n % letters.length]).join('');
}

// "Forgot password": the admin sets a temporary password and tells the person.
// Used on the Customers page and the Team page. Returns ask(account).
export default function useResetPassword() {
  const data = useAdminData();
  const modal = useModal();
  const toast = useToast();

  return function askResetPassword(account) {
    modal.open({
      title: 'Reset password for ' + account.name + '?',
      ok: 'Reset password',
      body: (
        <>
          <p className="mute">
            Use this when <b>{account.name}</b> forgot their password. Their old password stops working and they are signed out everywhere.
          </p>
          <label>
            Temporary password
            <input name="password" type="text" defaultValue={suggestPassword()} minLength={8} autoComplete="off" required />
            <small className="err">At least 8 characters</small>
          </label>
          <p className="note">Give them this password ({account.email}). They can change it in My account after signing in.</p>
        </>
      ),
      async onOk(values) {
        const password = values.password.trim();
        if (password.length < 8) return 'The temporary password needs at least 8 characters.';
        if (await data.resetPassword(account.id, password)) {
          toast('Password reset for ' + account.name + '. Temporary password: ' + password, 'success');
        }
      },
    });
  };
}
