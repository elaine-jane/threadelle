import GarmentMockup from './GarmentMockup';

// A checkerboard shows through see-through (transparent) pictures
const CHECKER = 'repeating-conic-gradient(#ececec 0% 25%, #ffffff 0% 50%) 50% / 16px 16px';

// A small picture of a design. With onClick it becomes a button that enlarges the picture.
export default function DesignThumb({ design, size = 88, onClick }) {
  const box = { width: size, height: size, borderRadius: '10px', border: '1px solid var(--border)', flex: 'none', display: 'grid', placeItems: 'center', overflow: 'hidden', background: CHECKER, padding: 0 };
  const ext = (design.file || '').split('.').pop().toUpperCase();

  // a layout from the design editor: the garment with the pictures on it
  const layoutSide = design.kind === 'layout' && (design.layers.some((l) => l.part !== 'back') ? 'front' : 'back');

  const content = layoutSide ? (
    <span style={{ width: '100%', height: '100%', background: 'var(--card-bg)', display: 'grid', placeItems: 'center' }}>
      <GarmentMockup garmentId={design.garmentId || 1} color={design.color || 'White'} side={layoutSide} layers={design.layers} label={'Preview of ' + design.name} style={{ width: '100%', height: '100%', display: 'block' }} />
    </span>
  ) : design.preview ? (
    <img src={design.preview} alt={'Preview of ' + design.name} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
  ) : (
    <span className="mute sm" style={{ textAlign: 'center', background: 'var(--card-bg)', width: '100%', height: '100%', display: 'grid', placeContent: 'center' }}>
      <b style={{ fontSize: '1.1rem' }}>{ext}</b>
      No preview
    </span>
  );

  if (!onClick) return <div style={box}>{content}</div>;
  return (
    <button type="button" onClick={onClick} aria-label={'View ' + design.name} title="Click to enlarge" style={{ ...box, cursor: 'zoom-in' }}>
      {content}
    </button>
  );
}
