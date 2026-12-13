import GarmentMockup from '../components/GarmentMockup';
import Icon from '../components/Icon';
import { partOf } from '../data/garmentShapes';
import { DesignBadge } from '../components/StatusBadges';
import { useModal } from '../context/ModalContext';

const CHECKER = 'repeating-conic-gradient(#ececec 0% 25%, #ffffff 0% 50%) 50% / 20px 20px';

// Opens a big picture of a design in a popup.
// Usage: const view = useDesignViewer();  view(design);
//        view(design, { onApprove: () => ... })   // adds an Approve button
export default function useDesignViewer() {
  const modal = useModal();

  return function openViewer(design, { onApprove } = {}) {
    modal.open({
      title: design.name,
      wide: true,
      ok: onApprove ? <><Icon name="check" /> Approve</> : 'Close',
      no: onApprove ? 'Close' : null,
      body: (
        <>
          <div style={{ background: CHECKER, border: '1px solid var(--border)', borderRadius: '12px', padding: '1rem', textAlign: 'center', minHeight: '10rem', display: 'grid', placeItems: 'center' }}>
            {design.kind === 'layout' ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', width: '100%', maxWidth: '560px', background: 'var(--card-bg)', borderRadius: '10px', padding: '.5rem' }}>
                {['front', 'back'].map((side) => (
                  <figure key={side} style={{ margin: 0 }}>
                    <GarmentMockup garmentId={design.garmentId || 1} color={design.color || 'White'} side={side} layers={design.layers} label={design.name + ', ' + side + ' view'} style={{ width: '100%', display: 'block' }} />
                    <figcaption className="mute sm">{side === 'front' ? 'Front and sleeves' : 'Back'}</figcaption>
                  </figure>
                ))}
              </div>
            ) : design.preview ? (
              <img src={design.preview} alt={'Preview of ' + design.name} style={{ maxWidth: '100%', maxHeight: '55vh', objectFit: 'contain' }} />
            ) : (
              <p className="mute" style={{ background: 'var(--card-bg)', padding: '1rem', borderRadius: '10px' }}>
                No preview for {design.file}. PDF files can’t be previewed here.
              </p>
            )}
          </div>
          <dl style={{ marginTop: '1rem' }}>
            <dt>File</dt>
            <dd>{design.file}</dd>
            {design.kind === 'layout' && (
              <>
                <dt>Pictures</dt>
                <dd>
                  {design.layers.map((l) => (
                    <div key={l.id}>
                      <a href={l.url} target="_blank" rel="noreferrer">
                        {l.file}
                      </a>{' '}
                      · {partOf(l.part).label.toLowerCase()}
                    </div>
                  ))}
                </dd>
              </>
            )}
            <dt>Status</dt>
            <dd>
              <DesignBadge status={design.status} />
            </dd>
            {design.status === 'rejected' && design.note && (
              <>
                <dt>Reason</dt>
                <dd>{design.note}</dd>
              </>
            )}
          </dl>
        </>
      ),
      onOk() {
        if (onApprove) onApprove();
      },
    });
  };
}
