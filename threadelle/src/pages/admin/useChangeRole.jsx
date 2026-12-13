import { useAdminData } from '../../context/AdminDataContext';
import { useModal } from '../../context/ModalContext';
import { useToast } from '../../context/ToastContext';
import { sameEmail } from '../../utils/format';
import RoleChoice from './RoleChoice';

// "Change role": make an account a customer, staff member or admin.
// Used on the Customers page and the Team page. Returns ask(account).
// account.role may be 'customer', 'Staff' or 'Admin' (the Team page writes them with a capital).
// The server checks the same rules and saves every change in role_changes
// (see threadelle_backend/api/admin/users.php, action "set_role").
export default function useChangeRole() {
  const data = useAdminData();
  const modal = useModal();
  const toast = useToast();

  return function askChangeRole(account) {
    const current = account.role.toLowerCase();
    modal.open({
      title: 'Change the role of ' + account.name,
      ok: 'Change role',
      body: (
        <>
          <p className="mute">
            {account.name} · {account.email}
          </p>
          <RoleChoice account={account} current={current} />
          <p className="note">
            {account.name} is signed out and signs in again with the same email and password. Their past orders, payments and messages stay in your records, and
            this change is saved in the role history. A customer with orders still in progress can only be changed once those are finished or cancelled.
          </p>
        </>
      ),
      async onOk(values) {
        const role = values.role;
        if (!role || role === current) return 'Choose a different role, or close this window.';
        const typed = values.confirm_email || '';
        if (role !== 'customer' && !sameEmail(typed, account.email)) {
          return typed ? 'The email you typed doesn’t match ' + account.name + '’s account.' : 'Type ' + account.name + '’s email to confirm.';
        }
        if (await data.setUserRole(account.id, role, typed.trim())) {
          toast(account.name + ' is now ' + (role === 'admin' ? 'an admin' : role === 'staff' ? 'staff' : 'a customer') + '.', 'success');
        }
      },
    });
  };
}
