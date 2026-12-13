import { DesignBadge } from '../../components/StatusBadges';
import { useSearchParams } from 'react-router-dom';
import ChoiceButtons from '../../components/ChoiceButtons';
import DesignThumb from '../../components/DesignThumb';
import PageHeader from '../../components/PageHeader';
import { useAdminData } from '../../context/AdminDataContext';
import useDesignViewer from '../../hooks/useDesignViewer';
import { designCounts, validOrders } from '../../utils/admin';

// Admins can see every design. Staff are the ones who approve and reject.
export default function Designs() {
  const data = useAdminData();
  const view = useDesignViewer();
  const [params, setParams] = useSearchParams();

  const filter = ['approved', 'pending', 'rejected'].includes(params.get('filter')) ? params.get('filter') : 'approved';
  const counts = designCounts(data.designs);
  const choices = [
    { id: 'approved', name: 'Approved (' + counts.approved + ')' },
    { id: 'pending', name: 'Needs review (' + counts.pending + ')' },
    { id: 'rejected', name: 'Rejected (' + counts.rejected + ')' },
  ];
  const shown = data.designs.filter((d) => d.status === filter);

  return (
    <>
      <PageHeader title="Designs" />
      <div className="stack">
        <div className="card">
          <ChoiceButtons choices={choices} current={filter} onChange={(id) => setParams({ filter: id }, { replace: true })} columns={3} />
        </div>

        {shown.length === 0 && (
          <div className="card empty">
            <b>No designs here</b>
            Nothing matches this filter.
          </div>
        )}

        {shown.map((d) => {
          const orders = validOrders(data.orders).filter((o) => o.designId === d.id);
          return (
            <div className="card row" key={d.id}>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                <DesignThumb design={d} size={64} onClick={() => view(d)} />
                <div>
                  <b>{d.name}</b>
                  <div className="mute sm">
                    {d.file} · {orders.length ? 'Used in ' + orders.length + ' order(s)' : 'Not used in any order yet'}
                  </div>
                  {d.status === 'rejected' && d.note && (
                    <div className="sm" style={{ marginTop: '.3rem' }}>
                      <b>Reason:</b> {d.note}
                    </div>
                  )}
                </div>
              </div>
              <DesignBadge status={d.status} />
            </div>
          );
        })}
        <p className="mute sm">Staff approve and reject designs. Admins can see the full picture here.</p>
      </div>
    </>
  );
}
