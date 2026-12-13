import GarmentMockup from './GarmentMockup';
import { PARTS, placementText, sideOf } from '../data/garmentShapes';

// For the shop (staff and admin order pages): how the artwork sits on the ordered garment.
// A layout from the design editor shows the front and the back, and lists the picture files
// of every part, so they can be opened and printed.
export default function PrintOnGarment({ order: o, design, size = 150 }) {
  const layout = design.kind === 'layout';
  const layers = layout ? design.layers : null;
  const sides = layout ? ['front', 'back'].filter((side) => layers.some((l) => (l.part === 'back') === (side === 'back'))) : [sideOf(o.location)];

  return (
    <div style={{ display: 'flex', gap: '.8rem', alignItems: 'center', flexWrap: 'wrap' }}>
      {sides.map((side) => (
        <div key={side} style={{ width: size, flex: 'none' }}>
          <GarmentMockup
            garmentId={o.garmentId}
            color={o.color}
            location={o.location}
            methodId={o.methodId}
            imageUrl={design.preview}
            placement={o.placement}
            layers={layers}
            side={side}
            style={{ width: '100%', height: 'auto', display: 'block' }}
            label={o.color + ' garment, ' + side + ' view. ' + (layout ? 'Custom layout.' : placementText(o.placement))}
          />
        </div>
      ))}
      <div className="mute sm" style={{ flex: '1 1 10rem' }}>
        {layout ? (
          <>
            Custom layout made in the design editor. The pictures on each part:
            <ul style={{ margin: '.3rem 0', paddingLeft: '1.1rem' }}>
              {PARTS.map((p) => {
                const mine = layers.filter((l) => l.part === p.id);
                if (!mine.length) return null;
                return (
                  <li key={p.id}>
                    <b>{p.label}:</b>{' '}
                    {mine.map((l, i) => (
                      <span key={l.id}>
                        {i > 0 && ', '}
                        <a href={l.url} target="_blank" rel="noreferrer">
                          {l.file}
                        </a>
                        {l.rotation ? ' (turned ' + l.rotation + '°)' : ''}
                      </span>
                    ))}
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <>
            How the artwork sits on this garment ({o.color}, {o.location.toLowerCase()}). {placementText(o.placement)}.
          </>
        )}{' '}
        Preview only.
      </div>
    </div>
  );
}
