import Icon from '../../components/Icon';
import { AlertBadge } from '../../components/StatusBadges';
import { useNavigate } from 'react-router-dom';
import Badge from '../../components/Badge';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import { useAdminData } from '../../context/AdminDataContext';
import { useModal } from '../../context/ModalContext';
import { useToast } from '../../context/ToastContext';
import { GARMENT_NAMES } from '../../data/catalog';
import { customerNameOf, unpaidOrders } from '../../utils/admin';
import { formatPeso } from '../../utils/format';

export default function Balances() {
  const data = useAdminData();
  const modal = useModal();
  const toast = useToast();
  const navigate = useNavigate();
  const unpaid = unpaidOrders(data);

  // CREATE: send a payment reminder (it shows up in the customer's Messages)
  function askRemind(u) {
    const name = customerNameOf(data, u.order);
    const message = 'Hi ' + name.split(' ')[0] + ', a friendly reminder that order #' + u.order.id + ' has a balance of ' + formatPeso(u.balance) + ' due before delivery. You can pay in the Payments page. Thank you!';
    modal.open({
      title: 'Remind ' + name + '?',
      ok: 'Send reminder',
      no: 'Cancel',
      body: (
        <>
          <p className="mute">This message will appear in the customer’s Messages. You can edit it first.</p>
          <label>
            Message
            <textarea name="message" rows={4} defaultValue={message} required />
            <small className="err">Write a message</small>
          </label>
        </>
      ),
      async onOk(values) {
        if (await data.sendReminder(u.order.id, values.message.trim())) toast('Reminder sent to ' + name + '.');
      },
    });
  }

  if (unpaid.length === 0) {
    return (
      <>
        <PageHeader title="Unpaid balances" />
        <div className="card empty">
          <Icon name="done" size={32} />
          <b>Everyone has paid in full</b>
          There are no unpaid balances right now.
        </div>
      </>
    );
  }

  // group the orders by customer, biggest balance first
  const byCustomer = {};
  unpaid.forEach((u) => {
    const name = customerNameOf(data, u.order);
    byCustomer[name] = byCustomer[name] || { name, items: [], balance: 0 };
    byCustomer[name].items.push(u);
    byCustomer[name].balance += u.balance;
  });
  const customers = Object.values(byCustomer).sort((a, b) => b.balance - a.balance);
  const total = unpaid.reduce((sum, u) => sum + u.balance, 0);
  const overdue = unpaid.filter((u) => u.overdue).length;

  return (
    <>
      <PageHeader title="Unpaid balances" />
      <div className="stack">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(190px, 100%),1fr))', gap: '1rem' }}>
          <StatCard value={formatPeso(total)} icon="balance" label="Total unpaid" hint="Still to collect" />
          <StatCard value={customers.length} icon="users" label="Customers" hint="with a balance" />
          <StatCard value={overdue} icon="alert" label="Overdue" hint="past the due date" />
        </div>

        {customers.map((c) => (
          <div className="card" key={c.name}>
            <div className="row">
              <h2>{c.name}</h2>
              <b>{formatPeso(c.balance)} unpaid</b>
            </div>
            {c.items.map((u) => (
              <div className="row" key={u.order.id} style={{ padding: '.8rem 0', borderTop: '1px solid var(--border)', marginTop: '.8rem', alignItems: 'flex-start' }}>
                <div>
                  <b>
                    Order #{u.order.id} · {GARMENT_NAMES[u.order.garmentId]} × {u.order.quantity}
                  </b>
                  <div className="mute sm">
                    Total {formatPeso(u.order.total)} · Paid {formatPeso(u.paid)} · Due {u.order.due}
                  </div>
                  {u.order.lastReminder && <div className="mute sm">Reminder sent {u.order.lastReminder}</div>}
                </div>
                <div className="acts">
                  {u.overdue ? <AlertBadge>Overdue</AlertBadge> : <Badge status="pending">Balance due</Badge>}
                  <b>{formatPeso(u.balance)}</b>
                  <button className="btn ghost s" aria-label={'Send payment reminder for order ' + u.order.id} onClick={() => askRemind(u)}>
                    Send reminder
                  </button>
                  <button className="btn s" aria-label={'View order ' + u.order.id} onClick={() => navigate('/admin/orders/' + u.order.id)}>
                    View order
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
