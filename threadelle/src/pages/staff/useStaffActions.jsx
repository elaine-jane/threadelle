import { useModal } from '../../context/ModalContext';
import { useStaffData } from '../../context/StaffDataContext';
import { useToast } from '../../context/ToastContext';
import { GARMENT_NAMES, ORDER_STATUSES } from '../../data/catalog';
import { formatPeso, today } from '../../utils/format';

const REJECT_REASONS = ['Image quality is too low', 'File type or size is not suitable', 'Design has copyright or content issues', 'Other'];

// Popups and actions for the staff pages. Every change gives a message, and many can be undone.
export default function useStaffActions() {
  const data = useStaffData();
  const modal = useModal();
  const toast = useToast();

  // UPDATE: change the status of an order
  function askStatus(order) {
    modal.open({
      title: 'Update order #' + order.id,
      no: 'Cancel',
      body: (
        <label>
          Status
          <select name="status" required defaultValue={order.status}>
            {ORDER_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      ),
      async onOk(values) {
        if (await data.setOrderStatus(order.id, values.status)) toast('Order #' + order.id + ' is now "' + values.status + '".');
      },
    });
  }

  // DELETE: remove an order and everything attached to it
  function askDeleteOrder(order) {
    modal.open({
      title: 'Delete order #' + order.id + '?',
      danger: true,
      ok: 'Delete',
      no: 'Keep it',
      body: <p className="mute">The order, its payments and its messages will be removed. The customer will no longer see it.</p>,
      async onOk() {
        if (await data.deleteOrder(order.id)) toast('Order #' + order.id + ' deleted.', 'info');
      },
    });
  }

  // UPDATE: approve a design (with Undo)
  async function approveDesign(design) {
    const before = { status: design.status, note: design.note };
    if (await data.setDesign(design.id, { status: 'approved', note: '' })) {
      toast('"' + design.name + '" approved.', 'success', () => data.setDesign(design.id, before));
    }
  }

  // UPDATE: reject a design. The reason is chosen from a list (easier than typing).
  function askReject(design) {
    modal.open({
      title: 'Reject "' + design.name + '"?',
      danger: true,
      ok: 'Reject design',
      no: 'Cancel',
      body: (
        <>
          <p className="mute">The customer will see the reason and can upload a new file.</p>
          <label>
            Reason
            <select name="reason" required defaultValue="">
              <option value="">Choose a reason</option>
              {REJECT_REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <small className="err">Please choose a reason</small>
          </label>
          <label>
            Note for the customer (optional)
            <input name="note" placeholder="e.g. Please upload a file at least 300 DPI" />
          </label>
        </>
      ),
      async onOk(values) {
        const before = { status: design.status, note: design.note };
        const note = values.reason + (values.note.trim() ? ' – ' + values.note.trim() : '');
        if (await data.setDesign(design.id, { status: 'rejected', note })) {
          toast('"' + design.name + '" rejected.', 'info', () => data.setDesign(design.id, before));
        }
      },
    });
  }

  // DELETE: remove a design. The safe choice ("Keep design") comes first and gets the focus.
  function askDeleteDesign(design) {
    const used = data.orders.some((o) => o.designId === design.id && o.status !== 'cancelled');
    if (used) return toast('An active order uses this design, so it can’t be deleted.', 'error');
    modal.open({
      title: 'Delete "' + design.name + '"?',
      danger: true,
      ok: 'Delete design',
      no: 'Keep design',
      body: <p className="mute">This removes the file from the customer’s account. This can’t be undone.</p>,
      async onOk() {
        if (await data.deleteDesign(design.id)) toast('"' + design.name + '" deleted.', 'info');
      },
    });
  }

  // CREATE: ask the customer to pay an amount for an order
  function askAddPayment() {
    const open = data.orders.filter((o) => o.status !== 'cancelled');
    if (open.length === 0) return toast('There are no open orders to add a payment to.', 'error');
    modal.open({
      title: 'New payment request',
      ok: 'Create',
      no: 'Cancel',
      body: (
        <>
          <label>
            Order
            <select name="orderId" required>
              {open.map((o) => (
                <option key={o.id} value={o.id}>
                  Order #{o.id} · {GARMENT_NAMES[o.garmentId]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Amount (₱)
            <input name="amount" type="number" min="1" required />
            <small className="err">Enter an amount</small>
          </label>
        </>
      ),
      async onOk(values) {
        const amount = Number(values.amount);
        if (!(amount > 0)) return 'Enter an amount above zero.';
        if (await data.addPaymentRequest(Number(values.orderId), amount)) toast('Payment request created. The customer can pay it now.');
      },
    });
  }

  // UPDATE: confirm a payment or record a cash payment (with Undo)
  async function markPaid(payment) {
    const before = { status: payment.status, date: payment.date, method: payment.method, ref: payment.ref };
    const saved = await data.setPayment(payment.id, {
      status: 'paid',
      date: today(),
      method: payment.method || 'Cash',
      ref: payment.ref || 'TH-' + String(Date.now()).slice(-8),
    });
    if (saved) toast('Payment of ' + formatPeso(payment.amount) + ' marked as paid.', 'success', () => data.setPayment(payment.id, before));
  }

  // DELETE: remove a payment record
  function askDeletePayment(payment) {
    modal.open({
      title: 'Delete this payment?',
      danger: true,
      ok: 'Delete',
      no: 'Keep it',
      body: <p className="mute">The payment record will be removed from the customer’s account too.</p>,
      async onOk() {
        if (await data.deletePayment(payment.id)) toast('Payment deleted.', 'info');
      },
    });
  }

  return { askStatus, askDeleteOrder, approveDesign, askReject, askDeleteDesign, askAddPayment, markPaid, askDeletePayment };
}
