import { useEffect, useState } from 'react';
import { newPayDetails } from '../utils/payment';
import OptionButton from './OptionButton';
import PaymentForm from './PaymentForm';

// The body of the "Pay now" popup. It keeps the latest details in detailsRef
// so the popup's Pay button can read them.
export default function PayNowBody({ payment, detailsRef, savedMethods, fullName }) {
  const [details, setDetails] = useState(() => newPayDetails(savedMethods, fullName));
  // keep the newest details where the popup's Pay button can read them
  useEffect(() => {
    detailsRef.current = details;
  }, [details, detailsRef]);

  return (
    <>
      <p className="mute">Order #{payment.orderId}</p>
      <label>Payment method</label>
      <div className="opts">
        {['GCash', 'Card', 'Bank transfer'].map((m) => (
          <OptionButton key={m} selected={details.method === m} onClick={() => setDetails({ ...details, method: m })}>
            <b>{m}</b>
          </OptionButton>
        ))}
      </div>
      <PaymentForm details={details} onChange={(patch) => setDetails({ ...details, ...patch })} savedMethods={savedMethods} amount={payment.amount} />
    </>
  );
}
