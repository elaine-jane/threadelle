import { useRef } from 'react';
import PayNowBody from '../../components/PayNowBody';
import { useAuth } from '../../context/AuthContext';
import { useCustomerData } from '../../context/CustomerDataContext';
import { useModal } from '../../context/ModalContext';
import { useToast } from '../../context/ToastContext';
import { formatPeso } from '../../utils/format';
import { buildPaymentRecord, validatePayment } from '../../utils/payment';

// Popups used on the Home, Orders, Order details and Payments pages
export default function useOrderActions() {
  const data = useCustomerData();
  const modal = useModal();
  const toast = useToast();
  const { user } = useAuth();
  const detailsRef = useRef(null);

  function askCancel(order) {
    const paid = data.payments.filter((p) => p.orderId === order.id && p.status === 'paid').reduce((sum, p) => sum + p.amount, 0);
    const verifying = data.payments.some((p) => p.orderId === order.id && p.status === 'verifying');
    modal.open({
      title: 'Cancel order #' + order.id + '?',
      danger: true,
      ok: 'Cancel order',
      no: 'Keep order',
      body: (
        <>
          <p className="mute">{paid ? 'You paid ' + formatPeso(paid) + '. It will be refunded to the same payment method in 3–5 days. ' : ''}{verifying ? 'You have a payment we have not confirmed yet. If we received it, we will refund it.' : ''}{!paid && !verifying ? 'Nothing has been charged yet.' : ''}</p>
          <label>
            Why are you cancelling?
            <select name="why" required defaultValue="">
              <option value="">Choose a reason</option>
              <option>Ordered by mistake</option>
              <option>Need to change the design</option>
              <option>Need to change sizes or quantity</option>
              <option>Other</option>
            </select>
            <small className="err">Please choose a reason</small>
          </label>
        </>
      ),
      async onOk(values) {
        if (!(await data.cancelOrder(order.id, values.why))) return;
        toast('Order #' + order.id + ' cancelled.' + (paid ? ' Refund is on its way.' : ''), 'info');
      },
    });
  }

  function openPayNow(payment) {
    modal.open({
      title: 'Pay ' + formatPeso(payment.amount),
      ok: 'Pay now',
      body: <PayNowBody payment={payment} detailsRef={detailsRef} savedMethods={data.savedMethods} fullName={user.name} />,
      async onOk() {
        const details = detailsRef.current;
        const error = validatePayment(details);
        if (error) return error; // shown inside the popup
        const { record, saveMethod } = buildPaymentRecord(details, data.savedMethods);
        try {
          await data.payPayment(payment.id, record, saveMethod);
        } catch (e) {
          return e.message; // shown inside the popup
        }
        toast('Payment submitted. We will confirm it within 1 business day.');
      },
    });
  }

  return { askCancel, openPayNow };
}
