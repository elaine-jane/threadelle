import Badge from '../../components/Badge';
import PageHeader from '../../components/PageHeader';
import { useStaffData } from '../../context/StaffDataContext';
import { formatPeso } from '../../utils/format';
import { paymentLabel } from '../../utils/payment';
import useStaffActions from './useStaffActions';

export default function Payments() {
  const data = useStaffData();
  const { markPaid, askDeletePayment, askAddPayment } = useStaffActions();

  return (
    <>
      <PageHeader
        title="Payments"
        cta={
          <button className="btn" onClick={askAddPayment}>
            + Payment request
          </button>
        }
      />
      {data.payments.length === 0 ? (
        <div className="card empty">
          <b>No payments</b>
          Payments will show up here.
        </div>
      ) : (
        <div className="stack">
          {data.payments.map((p) => {
            let info = 'Not paid yet';
            if (p.status === 'paid') info = p.method + ' · ' + p.date + (p.ref ? ' · Ref ' + p.ref : '');
            else if (p.status === 'verifying') info = p.method + ' · ref ' + p.ref + ' · check that the money arrived, then confirm';
            else if (p.cod) info = 'Cash on delivery / pickup';
            return (
              <div className="card row" key={p.id}>
                <div>
                  <b>{formatPeso(p.amount)}</b> <span className="mute">for order #{p.orderId}</span>{' '}
                  <Badge>{paymentLabel(p, data.payments, data.orders)}</Badge>
                  <div className="mute sm">{info}</div>
                </div>
                <div className="acts">
                  <Badge status={p.status} />
                  {p.status === 'verifying' && (
                    <button className="btn s" onClick={() => markPaid(p)}>
                      Confirm payment
                    </button>
                  )}
                  {p.status === 'pending' && (
                    <button className="btn s" onClick={() => markPaid(p)}>
                      Mark as paid
                    </button>
                  )}
                  <button className="btn danger s" onClick={() => askDeletePayment(p)}>
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
