import { useId, useRef, useState } from 'react';
import { COLORS } from '../data/catalog';
import { artBoxOf, cleanPlacement, layerBoxOf, partAreaOf, PARTS, printAreaOf, shapeOf } from '../data/garmentShapes';

const DARK = ['Black', 'Navy', 'Red'];
const EMBROIDERY = 3; // the method id in data/catalog.js
const STEP = 0.05;    // how far one arrow-key press moves the artwork

// A drawing of the garment with the customer's artwork on it.
// side = 'front' or 'back'
// placement = where the artwork sits in the print area (see data/garmentShapes.js)
// onMove = given only when the customer may drag the artwork: called with the new placement
// layers = a layout from the design editor: [{ part, url, x, y, w, h, rotation }], bottom first.
//          Given instead of imageUrl/location: every picture is drawn on its own part.
export default function GarmentMockup({ garmentId, color, location, methodId, imageUrl, side, label, placement, onMove, layers, style }) {
  const id = 'gm' + useId().replace(/[^a-zA-Z0-9]/g, ''); // so two drawings on one page do not mix
  const [brokenUrl, setBrokenUrl] = useState('');
  const groupRef = useRef(null);
  const drag = useRef(null);

  const shape = shapeOf(garmentId, side);
  const area = layers ? null : printAreaOf(garmentId, location, side);
  const fill = COLORS[color] || '#ccc';
  const line = DARK.includes(color) ? 'rgba(255,255,255,.32)' : 'rgba(40,30,35,.3)';
  const url = (id2) => 'url(#' + id + id2 + ')';
  const editing = Boolean(onMove && area);

  const box = area && artBoxOf(area, placement);

  // ----- dragging (mouse, finger or pen) -----
  // The pointer is read in the print area's own units, so it also works on the tilted sleeve.
  function toArea(e) {
    const pt = new DOMPoint(e.clientX, e.clientY);
    return pt.matrixTransform(groupRef.current.getScreenCTM().inverse());
  }
  function startDrag(e) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { start: toArea(e), from: cleanPlacement(placement) };
  }
  function moveDrag(e) {
    if (!drag.current) return;
    const { start, from } = drag.current;
    const now = toArea(e);
    const roomX = area.width * (1 - from.size);
    const roomY = area.height * (1 - from.size);
    onMove(
      cleanPlacement({
        ...from,
        x: roomX > 0 ? from.x + (now.x - start.x) / roomX : from.x,
        y: roomY > 0 ? from.y + (now.y - start.y) / roomY : from.y,
      })
    );
  }
  function endDrag() {
    drag.current = null;
  }
  function onKey(e) {
    const p = cleanPlacement(placement);
    const moves = { ArrowLeft: { x: p.x - STEP }, ArrowRight: { x: p.x + STEP }, ArrowUp: { y: p.y - STEP }, ArrowDown: { y: p.y + STEP } };
    if (!moves[e.key]) return;
    e.preventDefault();
    onMove(cleanPlacement({ ...p, ...moves[e.key] }));
  }
  const middle = area && { x: area.x + area.width / 2, y: area.y + area.height / 2 };
  const turn = area && area.turn ? `rotate(${area.turn} ${middle.x} ${middle.y})` : undefined;
  const showArt = imageUrl && imageUrl !== brokenUrl;
  const art = { href: imageUrl, ...box, preserveAspectRatio: location === 'Sleeve' ? 'xMidYMid meet' : 'xMidYMin meet' };

  return (
    <svg className="mockup" viewBox="0 0 240 260" role="img" aria-label={label} style={style}>
      <defs>
        {/* darker at the sides, so the garment looks round */}
        <linearGradient id={id + 'shade'}>
          <stop offset="0" stopColor="#000" stopOpacity=".2" />
          <stop offset=".3" stopColor="#fff" stopOpacity=".07" />
          <stop offset=".65" stopColor="#fff" stopOpacity=".03" />
          <stop offset="1" stopColor="#000" stopOpacity=".22" />
        </linearGradient>
        <filter id={id + 'blur'} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <clipPath id={id + 'clip'}>
          <path d={shape.body} />
        </clipPath>
        {area && methodId === EMBROIDERY && (
          <>
            <pattern id={id + 'thread'} width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
              <rect width="1" height="2" fill="#fff" opacity=".3" />
              <rect x="1" width=".7" height="2" fill="#000" opacity=".28" />
            </pattern>
            <filter id={id + 'raised'} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx=".6" dy="1" stdDeviation=".7" floodColor="#000" floodOpacity=".55" />
            </filter>
            <mask id={id + 'art'} maskUnits="userSpaceOnUse" {...box} style={{ maskType: 'alpha' }}>
              <image {...art} />
            </mask>
          </>
        )}
      </defs>

      <ellipse cx="120" cy="247" rx="66" ry="6" fill="#000" opacity=".14" filter={url('blur')} />
      {shape.inner && <path d={shape.inner} fill={fill} />}
      {shape.inner && <path d={shape.inner} fill="#000" opacity=".3" />}
      <path d={shape.body} fill={fill} stroke={line} strokeWidth="1.2" strokeLinejoin="round" />
      <g fill="none" stroke={line} strokeLinecap="round" strokeLinejoin="round">
        {shape.seams.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>

      {layers && <LayoutLayers id={id} garmentId={garmentId} side={side} layers={layers} />}

      {area && (
        <g transform={turn} ref={groupRef}>
          {/* while placing: the whole print area, so the customer sees how far the artwork can go */}
          {editing && <rect x={area.x} y={area.y} width={area.width} height={area.height} rx="2" fill="none" stroke={line} strokeWidth="1" strokeDasharray="2 2" />}
          {showArt ? (
            <>
              <image {...art} onError={() => setBrokenUrl(imageUrl)} filter={methodId === EMBROIDERY ? url('raised') : undefined} />
              {methodId === EMBROIDERY && <rect {...box} fill={url('thread')} mask={url('art')} />}
            </>
          ) : (
            <>
              <rect {...box} rx="2" fill="none" stroke={line} strokeWidth="1.5" strokeDasharray="4 3" />
              {location !== 'Sleeve' && (
                <text x={box.x + box.width / 2} y={box.y + box.height / 2 + 3} fontSize="9" textAnchor="middle" fill={DARK.includes(color) ? '#fff' : '#493b3b'} opacity=".8">
                  Your design
                </text>
              )}
            </>
          )}
        </g>
      )}

      {/* folds and shadows go over the artwork too, so it looks printed on the fabric */}
      <g clipPath={url('clip')} pointerEvents="none">
        <path d={shape.body} fill={url('shade')} />
        <g fill="none" strokeWidth="6" strokeLinecap="round" filter={url('blur')}>
          <path d="M66 102 Q84 130 74 176 M174 102 Q158 134 168 186 M92 226 Q112 206 108 180" stroke="#000" opacity=".16" />
          <path d="M76 106 Q94 136 84 182 M164 110 Q148 140 157 190" stroke="#fff" opacity=".13" />
        </g>
      </g>

      {(shape.parts || []).map((d) => (
        <path key={d} d={d} fill={fill} fillRule="evenodd" stroke={line} strokeWidth="1.2" strokeLinejoin="round" />
      ))}
      {(shape.cords || []).map((d) => (
        <path key={d} d={d} fill="none" stroke={DARK.includes(color) ? '#e9e4e4' : '#6e6a70'} strokeWidth="2" strokeLinecap="round" />
      ))}
      {(shape.dots || []).map(([x, y]) => (
        <circle key={y} cx={x} cy={y} r="1.8" fill="#fff" stroke="rgba(0,0,0,.45)" strokeWidth=".7" />
      ))}

      {/* the handle the customer drags, on top of everything (the arrow keys work too) */}
      {editing && (
        <g transform={turn}>
          <rect
            className="mockup-handle"
            {...box}
            rx="2"
            fill="transparent"
            stroke={DARK.includes(color) ? '#fff' : '#8b5361'}
            strokeWidth="1.2"
            tabIndex={0}
            role="button"
            aria-label="Artwork position. Drag it, or use the arrow keys, to move it."
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={onKey}
          />
        </g>
      )}
    </svg>
  );
}

// All the pictures of a layout that show on this side, each part cut to its print area
function LayoutLayers({ id, garmentId, side, layers }) {
  return PARTS.filter((p) => p.side === side).map((p) => {
    const mine = layers.filter((l) => l.part === p.id);
    if (!mine.length) return null;
    const area = partAreaOf(garmentId, p.id);
    const mx = area.x + area.width / 2;
    const my = area.y + area.height / 2;
    const clip = id + 'part' + p.id;
    return (
      <g key={p.id} transform={area.turn ? `rotate(${area.turn} ${mx} ${my})` : undefined}>
        <clipPath id={clip}>
          <rect x={area.x} y={area.y} width={area.width} height={area.height} />
        </clipPath>
        <g clipPath={'url(#' + clip + ')'}>
          {mine.map((l, i) => {
            const b = layerBoxOf(area, l);
            return (
              <image
                key={l.key || l.id || i}
                href={l.url}
                x={b.x}
                y={b.y}
                width={b.width}
                height={b.height}
                preserveAspectRatio="xMidYMid meet"
                transform={l.rotation ? `rotate(${l.rotation} ${b.cx} ${b.cy})` : undefined}
              />
            );
          })}
        </g>
      </g>
    );
  });
}
