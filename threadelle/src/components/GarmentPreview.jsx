import { useState } from 'react';
import GarmentMockup from './GarmentMockup';
import { GARMENT_NAMES, METHOD_NAMES } from '../data/catalog';
import { cleanPlacement, MIN_SIZE, sideOf } from '../data/garmentShapes';
import { useModal } from '../context/ModalContext';

// "How it will look": the garment with the artwork, front and back buttons, and a bigger view.
// item = { garmentId, color, location, methodId, imageUrl, fileName, placement, layers }
//   layers = a layout from the design editor (then location, imageUrl and placement are not used)
// onPlacementChange = given only where the customer may move and resize the artwork (the new-order wizard).
//   It is called with the new placement, or null for the standard spot.
// The parent gives it key={location}, so it turns to the printed side when the location changes.
export default function GarmentPreview({ item, large = false, onPlacementChange }) {
  const modal = useModal();
  const layers = item.layers || null;
  const printedSide = layers ? (layers.some((l) => l.part !== 'back') ? 'front' : 'back') : sideOf(item.location);
  const [side, setSide] = useState(printedSide);
  const garment = GARMENT_NAMES[item.garmentId] || 'T-shirt';
  const editable = !layers && Boolean(onPlacementChange) && side === printedSide;
  const p = cleanPlacement(item.placement);

  let caption = item.location + ' · ' + METHOD_NAMES[item.methodId];
  if (layers) {
    const here = layers.filter((l) => (side === 'back' ? l.part === 'back' : l.part !== 'back')).length;
    caption = here ? 'Your own layout · ' + METHOD_NAMES[item.methodId] : 'Nothing is printed on this side.';
  } else if (side !== printedSide) caption = 'Nothing is printed on this side.';
  else if (!item.imageUrl && item.fileName) caption = 'We can’t show a picture of ' + item.fileName + ' here. It will be printed inside the dashed box.';
  else if (!item.imageUrl) caption = 'Your artwork goes inside the dashed box.';

  function enlarge() {
    modal.open({ title: 'How it will look', wide: true, ok: 'Close', no: null, body: <GarmentPreview item={item} large />, onOk() {} });
  }

  return (
    <div className={'gprev' + (large ? ' large' : '')}>
      <GarmentMockup
        {...item}
        side={side}
        onMove={editable ? onPlacementChange : undefined}
        label={item.color + ' ' + garment + ', ' + side + ' view. ' + caption}
      />

      {editable && (
        <div className="gprev-place">
          <p className="mute sm">Drag the design to move it. Use the slider to make it smaller or bigger.</p>
          <label className="gprev-size">
            <span>Size</span>
            <input
              type="range"
              min={MIN_SIZE * 100}
              max="100"
              step="5"
              value={Math.round(p.size * 100)}
              style={{ '--fill': ((p.size - MIN_SIZE) / (1 - MIN_SIZE)) * 100 + '%' }}
              onChange={(e) => onPlacementChange(cleanPlacement({ ...p, size: Number(e.target.value) / 100 }))}
            />
            <span className="sm">{Math.round(p.size * 100)}%</span>
          </label>
          {item.placement && (
            <button type="button" className="btn ghost s" onClick={() => onPlacementChange(null)}>
              Reset position
            </button>
          )}
        </div>
      )}

      <div className="acts">
        {['front', 'back'].map((s) => (
          <button key={s} type="button" className="btn ghost s" aria-pressed={side === s} onClick={() => setSide(s)}>
            {s === 'front' ? 'Front' : 'Back'}
          </button>
        ))}
        {!large && (
          <button type="button" className="btn ghost s" onClick={enlarge}>
            Enlarge
          </button>
        )}
      </div>
      <p className="sm">{caption}</p>
      <p className="mute sm">Preview only. Colours, size and position can differ a little on the real garment.</p>
    </div>
  );
}
