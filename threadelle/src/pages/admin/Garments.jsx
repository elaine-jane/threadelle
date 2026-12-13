import { useAdminData } from '../../context/AdminDataContext';
import { useAdminSettings } from '../../context/AdminSettingsContext';
import { garmentRows } from '../../utils/admin';
import { formatPeso } from '../../utils/format';

// Sales by garment. This is shown inside the Sales page ("By garment").
export default function GarmentsContent() {
  const data = useAdminData();
  const { costs } = useAdminSettings();

  const rows = garmentRows(data.orders, costs);
  const totalPieces = rows.reduce((sum, r) => sum + r.pieces, 0);
  const best = rows.reduce((top, r) => (r.pieces > top.pieces ? r : top), rows[0]);

  if (totalPieces === 0) {
    return (
      <div className="card empty">
        <b>No garment sales yet</b>
        Orders will show up here once customers place them.
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="note" style={{ marginTop: 0 }}>
        <b>Best seller:</b> {best.name} with {best.pieces} pieces ordered.
      </div>
      {rows.map((r) => {
        const share = Math.round((r.pieces / totalPieces) * 100);
        const margin = r.revenue > 0 ? Math.round((r.profit / r.revenue) * 100) : 0;
        return (
          <div className="card" key={r.name}>
            <div className="row">
              <div>
                <b>{r.name}</b>
                <div className="mute sm">
                  {r.orders} order(s) · {r.pieces} pieces
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <b>{formatPeso(r.revenue)}</b>
                <div className="mute sm">
                  Profit {formatPeso(r.profit)} ({margin}%)
                </div>
              </div>
            </div>
            <div style={{ background: 'var(--tint)', borderRadius: '99px', height: '10px', marginTop: '.8rem' }}>
              <div style={{ width: share + '%', height: '100%', borderRadius: '99px', background: 'var(--primary-dark)' }} />
            </div>
            <div className="mute sm" style={{ marginTop: '.3rem' }}>
              {share}% of all pieces ordered
            </div>
          </div>
        );
      })}
    </div>
  );
}
