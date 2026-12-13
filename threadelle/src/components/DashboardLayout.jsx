import { useContext } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AdminDataContext } from '../context/AdminDataContext';
import { CustomerDataContext } from '../context/CustomerDataContext';
import { StaffDataContext } from '../context/StaffDataContext';
import { useModal } from '../context/ModalContext';
import UserMenu from './UserMenu';
import usePageStyles from '../hooks/usePageStyles';
import { MENUS, PORTAL_NAMES } from '../menus';
import customerCss from '../styles/customer.css?inline';
import adminCss from '../styles/admin.css?inline';
import staffCss from '../styles/staff.css?inline';

// Which CSS files each dashboard uses (created once, so they are not added again on every redraw)
const STYLES = {
  customer: [customerCss],
  staff: [customerCss, staffCss],
  admin: [customerCss, adminCss],
};

// The top bar + menu shared by the customer, staff and admin dashboards
export default function DashboardLayout({ role }) {
  usePageStyles(STYLES[role]);

  const { user, logout } = useAuth();
  const modal = useModal();
  const navigate = useNavigate();
  const location = useLocation();
  const base = '/' + role;
  const customer = useContext(CustomerDataContext); // only exists on the customer dashboard
  const staff = useContext(StaffDataContext);       // only exists on the staff dashboard
  const admin = useContext(AdminDataContext);       // only exists on the admin dashboard
  // red number on the Messages button: new replies (customer) or customers waiting (staff)
  const unread = customer ? customer.unreadCount : staff ? staff.waitingCount : 0;

  // the red number on a menu button (0 = no number)
  function badgeCount(item) {
    if (item.path === 'messages') return unread;
    if (item.path === 'orders' && staff) return staff.overdueCount; // late orders
    if (item.path === 'balances' && admin) return admin.unpaidCount; // orders not fully paid
    return 0;
  }

  function isActive(item) {
    if (!item.path) return location.pathname === base;
    return location.pathname.startsWith(base + '/' + item.path);
  }

  function askSignOut() {
    modal.open({
      title: 'Sign out?',
      ok: 'Sign out',
      no: 'Stay signed in',
      body: <p className="mute">You will need to sign in again to continue.</p>,
      onOk() {
        logout();
        navigate('/login');
      },
    });
  }

  return (
    <div className={role + '-page'}>
      <header className="topnav">
        <div className="brand">
          <span className="logo">Threadelle</span>
          <small>{PORTAL_NAMES[role]}</small>
        </div>
        <nav id="nav" aria-label="Main">
          {MENUS[role].map((item) => {
            const count = badgeCount(item);
            return (
              <button key={item.path} aria-current={isActive(item) ? 'page' : undefined} onClick={() => navigate(item.path ? base + '/' + item.path : base)}>
                {item.label}
                {count > 0 && (
                  <span className="badge b-bad" style={{ marginLeft: '.4rem' }}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <UserMenu user={user} accountActive={location.pathname === base + '/account'} onAccount={() => navigate(base + '/account')} onSignOut={askSignOut} />
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
