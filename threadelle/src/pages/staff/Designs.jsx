import Icon from '../../components/Icon';
import { DesignBadge } from '../../components/StatusBadges';
import DesignThumb from '../../components/DesignThumb';
import useDesignViewer from '../../hooks/useDesignViewer';
import PageHeader from '../../components/PageHeader';
import { useStaffData } from '../../context/StaffDataContext';
import useStaffActions from './useStaffActions';

const GROUPS = [
  { status: 'pending', title: 'Needs review' },
  { status: 'approved', title: 'Approved' },
  { status: 'rejected', title: 'Rejected' },
];

// One design card. Layout: info (left) | decision buttons (right) | delete (bottom)
function DesignCard({ design: d }) {
  const data = useStaffData();
  const { approveDesign, askReject, askDeleteDesign } = useStaffActions();
  const view = useDesignViewer();

  // orders that use this design (it can't be deleted while they are active)
  const activeOrders = data.orders.filter((o) => o.designId === d.id && o.status !== 'cancelled');
  const canDelete = activeOrders.length === 0;
  const footerText = canDelete ? 'Not used in any active order' : 'Used in order ' + activeOrders.map((o) => '#' + o.id).join(', ') + ', so it can’t be deleted yet';

  return (
    <div className="card">
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
          <DesignThumb design={d} onClick={() => view(d, d.status !== 'approved' ? { onApprove: () => approveDesign(d) } : {})} />
          <div>
            <b>{d.name}</b>
            <div className="mute sm">{d.file}</div>
            <div style={{ marginTop: '.5rem' }}>
              <DesignBadge status={d.status} />
            </div>
            {d.status === 'rejected' && d.note && (
              <div className="sm" style={{ marginTop: '.5rem' }}>
                <b>Reason:</b> {d.note}
              </div>
            )}
          </div>
        </div>
        <div className="acts">
          {d.status === 'pending' && (
            <>
              <button className="btn" aria-label={'Approve ' + d.name} onClick={() => approveDesign(d)}>
                <Icon name="check" /> Approve
              </button>
              <button className="btn ghost" aria-label={'Reject ' + d.name} onClick={() => askReject(d)}>
                <Icon name="close" /> Reject
              </button>
            </>
          )}
          {d.status === 'approved' && (
            <button className="btn ghost" aria-label={'Change ' + d.name + ' to rejected'} onClick={() => askReject(d)}>
              Change to rejected
            </button>
          )}
          {d.status === 'rejected' && (
            <button className="btn ghost" aria-label={'Change ' + d.name + ' to approved'} onClick={() => approveDesign(d)}>
              Change to approved
            </button>
          )}
        </div>
      </div>
      <div className="row" style={{ borderTop: '1px solid var(--border)', marginTop: '1rem', paddingTop: '.8rem' }}>
        <span className="mute sm">{footerText}</span>
        <button className="btn danger" aria-label={'Delete ' + d.name} disabled={!canDelete} onClick={() => askDeleteDesign(d)}>
          <Icon name="trash" /> Delete
        </button>
      </div>
    </div>
  );
}

export default function Designs() {
  const data = useStaffData();

  return (
    <>
      <PageHeader title="Designs" />
      {data.designs.length === 0 ? (
        <div className="card empty">
          <b>No designs</b>
          Customer artwork will show up here.
        </div>
      ) : (
        <>
          <p className="mute" style={{ marginBottom: '1rem' }}>
            Review customer artwork before printing starts. Approved designs can go to production.
          </p>
          <div className="stack">
            {GROUPS.map((group) => {
              const designs = data.designs.filter((d) => d.status === group.status);
              if (designs.length === 0) return null; // skip empty groups
              return (
                <div key={group.status}>
                  <h2 style={{ marginBottom: '.7rem' }}>
                    {group.title} <span className="mute sm">({designs.length})</span>
                  </h2>
                  <div className="stack">
                    {designs.map((d) => (
                      <DesignCard key={d.id} design={d} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
