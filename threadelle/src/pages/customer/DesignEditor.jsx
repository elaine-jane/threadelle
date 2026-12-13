import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import Badge from '../../components/Badge';
import DropZone from '../../components/DropZone';
import GarmentMockup from '../../components/GarmentMockup';
import Icon from '../../components/Icon';
import PageHeader from '../../components/PageHeader';
import { COLORS, GARMENT_INFO } from '../../data/catalog';
import { layerBoxOf, partAreaOf, PARTS } from '../../data/garmentShapes';
import { useCustomerData } from '../../context/CustomerDataContext';
import { useModal } from '../../context/ModalContext';
import { useToast } from '../../context/ToastContext';
import { checkFile } from '../../utils/files';
import { findById } from '../../utils/format';

// The design editor (My designs -> Create a design).
// The customer puts their pictures on every part of the garment: front, back and both sleeves.
// Each picture can be moved, resized, turned, put in front or behind, copied and removed.
// Saved as a "layout" (see threadelle_backend/api/designs/layout.php).
//
// A layer (one picture) = { key, part, sourceId, url, file, x, y, w, h, rotation }
//   x, y = its centre, w, h = its size: all as parts of that part's print area (see data/garmentShapes.js)
//   The layers list is bottom first: a later layer of the same part is drawn on top.

const MAX_LAYERS = 40;
const HISTORY = 50; // how many steps Undo remembers

let lastKey = 0;
const newKey = () => 'L' + ++lastKey;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const canPlace = (d) => d.kind !== 'layout' && d.preview && d.status !== 'rejected'; // PDFs have no picture to place

export default function DesignEditor() {
  const { id } = useParams();
  const data = useCustomerData();
  const existing = id ? findById(data.designs, Number(id)) : null;
  if (id && (!existing.id || existing.kind !== 'layout')) return <Navigate to="/customer/designs" replace />;
  // a new key per design, so opening another design starts fresh
  return <Editor key={id || 'new'} existing={existing} />;
}

function Editor({ existing }) {
  const data = useCustomerData();
  const modal = useModal();
  const toast = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(existing ? existing.name : 'My design');
  const [garmentId, setGarmentId] = useState((existing && existing.garmentId) || 1);
  const [color, setColor] = useState((existing && existing.color) || 'White');
  const [layers, setLayers] = useState(() => (existing ? existing.layers.map((l) => ({ ...l, key: newKey() })) : []));
  const [part, setPart] = useState(() => (existing && existing.layers[0] ? existing.layers[0].part : 'front'));
  const [selected, setSelected] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const history = useRef([]);
  const [canUndo, setCanUndo] = useState(false);

  const usedByOrder = Boolean(existing) && data.orders.some((o) => o.designId === existing.id);
  const partLayers = layers.filter((l) => l.part === part);
  const sel = layers.find((l) => l.key === selected && l.part === part) || null;

  // ----- changing the layers (every change can be undone) -----
  function remember() {
    history.current = [...history.current.slice(-(HISTORY - 1)), layers];
    setCanUndo(true);
    setDirty(true);
  }
  function commit(next) {
    remember();
    setLayers(next);
  }
  function undo() {
    if (!history.current.length) return;
    setLayers(history.current[history.current.length - 1]);
    history.current = history.current.slice(0, -1);
    setCanUndo(history.current.length > 0);
    setDirty(true);
  }
  // while dragging: change without remembering every small step (remember() runs once when it starts)
  const patchLayer = (key, patch) => setLayers((all) => all.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const changeSelected = (patch) => sel && commit(layers.map((l) => (l.key === sel.key ? { ...l, ...patch } : l)));

  function removeLayer(key) {
    commit(layers.filter((l) => l.key !== key));
    if (selected === key) setSelected(null);
  }

  // Move a layer one step up (+1) or down (-1) among the pictures of its part
  function restack(key, step) {
    const same = layers.filter((l) => l.part === part);
    const i = same.findIndex((l) => l.key === key);
    const j = i + step;
    if (j < 0 || j >= same.length) return;
    const a = layers.indexOf(same[i]);
    const b = layers.indexOf(same[j]);
    const next = [...layers];
    [next[a], next[b]] = [next[b], next[a]];
    commit(next);
  }

  function duplicate() {
    if (!sel || layers.length >= MAX_LAYERS) return;
    const copy = { ...sel, key: newKey(), x: clamp(sel.x + 0.06, 0, 1), y: clamp(sel.y + 0.06, 0, 1) };
    commit([...layers, copy]);
    setSelected(copy.key);
  }

  // Fit the picture inside the whole print area, as big as it can be (keeps its shape)
  function fill() {
    if (!sel) return;
    const area = partAreaOf(garmentId, part);
    const ratio = (sel.w * area.width) / (sel.h * area.height);
    const width = Math.min(area.width, area.height * ratio);
    changeSelected({ x: 0.5, y: 0.5, rotation: 0, w: width / area.width, h: width / ratio / area.height });
  }

  // ----- adding a picture -----
  async function addPicture(design) {
    if (layers.length >= MAX_LAYERS) return toast('A design can have up to ' + MAX_LAYERS + ' pictures.', 'error');
    const ratio = await imageRatio(design.preview);
    const area = partAreaOf(garmentId, part);
    // start at 60% of the print area, keeping the picture's own shape
    const width = Math.min(area.width * 0.6, area.height * 0.6 * ratio);
    const layer = {
      key: newKey(), part, sourceId: design.id, url: design.preview, file: design.file,
      x: 0.5, y: 0.5, w: width / area.width, h: width / ratio / area.height, rotation: 0,
    };
    commit([...layers, layer]);
    setSelected(layer.key);
  }

  function openPicker() {
    modal.open({
      title: 'Add a picture',
      wide: true,
      ok: 'Close',
      no: null,
      body: (
        <PicturePicker
          designs={data.designs.filter(canPlace)}
          upload={data.uploadDesign}
          onPick={(design) => {
            modal.close();
            addPicture(design);
          }}
        />
      ),
      onOk() {},
    });
  }

  // ----- saving -----
  async function save() {
    if (!name.trim()) return toast('Please give your design a name.', 'error');
    if (!layers.length) return toast('Add at least one picture before saving.', 'error');
    setBusy(true);
    try {
      const result = await data.saveLayout({
        id: existing && !usedByOrder ? existing.id : 0,
        name: name.trim(),
        garmentId,
        color,
        layers: layers.map(({ part: p, sourceId, x, y, w, h, rotation }) => ({ part: p, sourceId, x, y, w, h, rotation: Math.round(rotation) })),
      });
      setDirty(false);
      toast(result.copied ? result.message : 'Design saved. We will check it within 1 business day.');
      if (!existing || existing.id !== result.id) navigate('/customer/designs/editor/' + result.id, { replace: true });
    } catch (e) {
      toast(e.message, 'error');
    }
    setBusy(false);
  }

  function leave() {
    if (!dirty) return navigate('/customer/designs');
    modal.open({
      title: 'Leave without saving?',
      danger: true,
      ok: 'Leave',
      no: 'Keep editing',
      body: <p className="mute">Your changes to this design will be lost.</p>,
      onOk() {
        navigate('/customer/designs');
      },
    });
  }

  // a warning when closing or reloading the tab with unsaved changes
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // Ctrl+Z anywhere on the page (but not while typing the name)
  useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) {
        e.preventDefault();
        undo();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <>
      <PageHeader title={existing ? 'Edit design' : 'Create a design'} />

      <div className="ed-bar card">
        <button type="button" className="btn ghost s" onClick={leave}>
          <Icon name="back" /> My designs
        </button>
        <input className="ed-name" value={name} maxLength={100} onChange={(e) => { setName(e.target.value); setDirty(true); }} aria-label="Design name" />
        {existing && <Badge status={existing.status} />}
        <button type="button" className="btn ghost s" onClick={undo} disabled={!canUndo}>
          <Icon name="undo" /> Undo
        </button>
        <button type="button" className="btn" onClick={save} disabled={busy}>
          {busy ? 'Saving…' : dirty || !existing ? 'Save design' : 'Saved'}
        </button>
      </div>
      {usedByOrder && <p className="note">This design is used by an order, so it stays as it is. When you save, your changes become a new design.</p>}

      <div className="ed">
        {/* Left: the parts of the garment and the pictures on the chosen one */}
        <div className="card ed-side">
          <h3>Part of the garment</h3>
          <div className="ed-parts" role="tablist" aria-label="Part of the garment">
            {PARTS.map((p) => {
              const n = layers.filter((l) => l.part === p.id).length;
              return (
                <button key={p.id} type="button" role="tab" aria-selected={part === p.id} className="btn ghost s" onClick={() => { setPart(p.id); setSelected(null); }}>
                  {p.label}
                  {n > 0 && <span className="ed-count">{n}</span>}
                </button>
              );
            })}
          </div>

          <button type="button" className="btn" style={{ width: '100%', marginTop: '1rem' }} onClick={openPicker}>
            <Icon name="plus" /> Add a picture
          </button>

          <h3 style={{ marginTop: '1.2rem' }}>Pictures on the {PARTS.find((p) => p.id === part).label.toLowerCase()}</h3>
          {partLayers.length === 0 && <p className="mute sm">Nothing here yet.</p>}
          <ul className="ed-layers">
            {[...partLayers].reverse().map((l, i) => (
              <li key={l.key} className={l.key === selected ? 'on' : ''}>
                <button type="button" className="ed-layer" onClick={() => setSelected(l.key)} aria-pressed={l.key === selected}>
                  <img src={l.url} alt="" />
                  <span>{l.file}</span>
                </button>
                <span className="ed-layer-acts">
                  <button type="button" className="btn ghost s" title="Bring forward" aria-label={'Bring ' + l.file + ' forward'} disabled={i === 0} onClick={() => restack(l.key, 1)}>
                    <Icon name="up" size={14} />
                  </button>
                  <button type="button" className="btn ghost s" title="Send backward" aria-label={'Send ' + l.file + ' backward'} disabled={i === partLayers.length - 1} onClick={() => restack(l.key, -1)}>
                    <Icon name="down" size={14} />
                  </button>
                  <button type="button" className="btn ghost s" title="Remove" aria-label={'Remove ' + l.file} onClick={() => removeLayer(l.key)}>
                    <Icon name="trash" size={14} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Middle: the print area of the chosen part, big, where the pictures are moved */}
        <div className="card ed-stage">
          <PartCanvas
            garmentId={garmentId}
            color={color}
            part={part}
            layers={partLayers}
            selected={sel ? sel.key : null}
            onSelect={setSelected}
            onStart={remember}
            onChange={patchLayer}
            onRemove={removeLayer}
          />
          {partLayers.length === 0 && (
            <button type="button" className="btn ghost ed-empty" onClick={openPicker}>
              <Icon name="plus" /> Add a picture to the {PARTS.find((p) => p.id === part).label.toLowerCase()}
            </button>
          )}
          <div className="acts ed-tools" aria-label="Selected picture">
            <button type="button" className="btn ghost s" disabled={!sel} onClick={() => changeSelected({ x: 0.5, y: 0.5 })}>
              Centre
            </button>
            <button type="button" className="btn ghost s" disabled={!sel} onClick={fill}>
              Fill the area
            </button>
            <button type="button" className="btn ghost s" disabled={!sel || !sel.rotation} onClick={() => changeSelected({ rotation: 0 })}>
              <Icon name="straighten" size={14} /> Straighten
            </button>
            <button type="button" className="btn ghost s" disabled={!sel} onClick={duplicate}>
              <Icon name="copy" size={14} /> Duplicate
            </button>
            <button type="button" className="btn ghost s" disabled={!sel} onClick={() => removeLayer(sel.key)}>
              <Icon name="trash" size={14} /> Remove
            </button>
          </div>
          <p className="mute sm" style={{ textAlign: 'center' }}>
            Drag a picture to move it. Drag the corner dot to resize, the top dot to turn. Arrow keys move it a little; Delete removes it.
            Anything outside the dashed box is not printed.
          </p>
        </div>

        {/* Right: how the whole garment looks */}
        <div className="card ed-preview">
          <h3>How it will look</h3>
          <label>
            Garment
            <select value={garmentId} onChange={(e) => { setGarmentId(Number(e.target.value)); setDirty(true); }}>
              {GARMENT_INFO.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <div className="ed-colors" role="radiogroup" aria-label="Colour">
            {Object.entries(COLORS).map(([c, hex]) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                title={c}
                style={{ background: hex }}
                onClick={() => { setColor(c); setDirty(true); }}
              />
            ))}
          </div>
          <div className="ed-views">
            {['front', 'back'].map((side) => (
              <figure key={side}>
                <GarmentMockup garmentId={garmentId} color={color} side={side} layers={layers} label={color + ' garment, ' + side + ' view, with your design'} />
                <figcaption className="mute sm">{side === 'front' ? 'Front and sleeves' : 'Back'}</figcaption>
              </figure>
            ))}
          </div>
          <p className="mute sm">Your design fits every garment. The garment and colour here are only for the preview; you choose them when you order.</p>
        </div>
      </div>
    </>
  );
}

// The shape (width / height) of a picture, 1 if it can't be read (some SVG files)
function imageRatio(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1);
    img.onerror = () => resolve(1);
    img.src = url;
  });
}

// ----- The big print area where the pictures are moved, resized and turned -----
function PartCanvas({ garmentId, color, part, layers, selected, onSelect, onStart, onChange, onRemove }) {
  const svgRef = useRef(null);
  const drag = useRef(null);

  // The print area is drawn from (0, 0), with some room around it
  const area0 = partAreaOf(garmentId, part);
  const W = area0.width;
  const H = area0.height;
  const area = { x: 0, y: 0, width: W, height: H };
  const pad = Math.max(W, H) * 0.22;
  const u = (Math.max(W, H) + pad * 2) / 420; // about one screen pixel, so the handles keep their size
  const dark = ['Black', 'Navy', 'Red'].includes(color);
  const ink = dark ? '#fff' : '#2b2026';

  function point(e) {
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(svgRef.current.getScreenCTM().inverse());
  }

  // mode = 'move' | 'resize' | 'turn'
  function start(e, layer, mode) {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    svgRef.current.focus({ preventScroll: true }); // so the arrow keys work right after clicking
    onSelect(layer.key);
    onStart();
    const b = layerBoxOf(area, layer);
    drag.current = { mode, layer, start: point(e), centre: { x: b.cx, y: b.cy } };
  }

  function move(e) {
    const d = drag.current;
    if (!d) return;
    const p = point(e);
    const { layer: l, start: s, centre: c } = d;
    if (d.mode === 'move') {
      onChange(l.key, { x: clamp(l.x + (p.x - s.x) / W, 0, 1), y: clamp(l.y + (p.y - s.y) / H, 0, 1) });
    } else if (d.mode === 'resize') {
      const scale = Math.hypot(p.x - c.x, p.y - c.y) / Math.max(Math.hypot(s.x - c.x, s.y - c.y), 0.001);
      // not smaller than 5% and not bigger than 3 times the print area
      const lo = Math.max(0.05 / Math.max(l.w, l.h), 0.05);
      const hi = 3 / Math.max(l.w, l.h);
      const k = clamp(scale, lo, hi);
      onChange(l.key, { w: l.w * k, h: l.h * k });
    } else {
      let deg = l.rotation + ((Math.atan2(p.y - c.y, p.x - c.x) - Math.atan2(s.y - c.y, s.x - c.x)) * 180) / Math.PI;
      deg = ((((deg + 180) % 360) + 360) % 360) - 180;
      const snap = Math.round(deg / 45) * 45; // clicks into straight and diagonal angles
      onChange(l.key, { rotation: Math.abs(deg - snap) < 4 ? snap : Math.round(deg) });
    }
  }

  function end() {
    drag.current = null;
  }

  function onKey(e) {
    const l = layers.find((x) => x.key === selected);
    if (!l) return;
    const step = e.shiftKey ? 0.05 : 0.01;
    const moves = { ArrowLeft: { x: l.x - step }, ArrowRight: { x: l.x + step }, ArrowUp: { y: l.y - step }, ArrowDown: { y: l.y + step } };
    if (moves[e.key]) {
      e.preventDefault();
      onStart();
      const m = moves[e.key];
      onChange(l.key, { x: clamp(m.x ?? l.x, 0, 1), y: clamp(m.y ?? l.y, 0, 1) });
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      onRemove(l.key);
    } else if (e.key === 'Escape') {
      onSelect(null);
    }
  }

  const sel = layers.find((l) => l.key === selected);
  const sb = sel && layerBoxOf(area, sel);
  const turn = (l, b) => (l.rotation ? `rotate(${l.rotation} ${b.cx} ${b.cy})` : undefined);
  const clipId = 'edclip' + part;

  return (
    <svg
      ref={svgRef}
      className="ed-canvas"
      viewBox={`${-pad} ${-pad} ${W + pad * 2} ${H + pad * 2}`}
      tabIndex={0}
      role="application"
      aria-label={'Print area of the ' + part.replace('_', ' ') + '. ' + layers.length + ' pictures. Select a picture, then use the arrow keys to move it.'}
      onKeyDown={onKey}
      onPointerDown={() => onSelect(null)}
      style={{ background: COLORS[color] || '#eee' }}
    >
      <defs>
        <clipPath id={clipId}>
          <rect {...area} />
        </clipPath>
      </defs>

      {/* outside the print area: shown faintly, because it will not be printed */}
      <g opacity=".22" pointerEvents="none">
        {layers.map((l) => {
          const b = layerBoxOf(area, l);
          return <image key={l.key} href={l.url} x={b.x} y={b.y} width={b.width} height={b.height} preserveAspectRatio="xMidYMid meet" transform={turn(l, b)} />;
        })}
      </g>
      <g clipPath={`url(#${clipId})`}>
        {layers.map((l) => {
          const b = layerBoxOf(area, l);
          return (
            <image
              key={l.key}
              href={l.url}
              x={b.x}
              y={b.y}
              width={b.width}
              height={b.height}
              preserveAspectRatio="xMidYMid meet"
              transform={turn(l, b)}
              style={{ cursor: 'move' }}
              onPointerDown={(e) => start(e, l, 'move')}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
            />
          );
        })}
      </g>
      <rect {...area} fill="none" stroke={ink} strokeOpacity=".55" strokeWidth={u * 1.5} strokeDasharray={`${u * 6} ${u * 4}`} pointerEvents="none" />

      {/* the chosen picture: a frame to drag (also outside the print area), a resize dot and a turn dot */}
      {sel && (
        <g transform={turn(sel, sb)}>
          <rect
            x={sb.x}
            y={sb.y}
            width={sb.width}
            height={sb.height}
            fill="transparent"
            stroke="#8b5361"
            strokeWidth={u * 2}
            style={{ cursor: 'move', touchAction: 'none' }}
            onPointerDown={(e) => start(e, sel, 'move')}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          />
          <line x1={sb.cx} y1={sb.y} x2={sb.cx} y2={sb.y - u * 22} stroke="#8b5361" strokeWidth={u * 2} pointerEvents="none" />
          {[
            { mode: 'turn', cx: sb.cx, cy: sb.y - u * 22, cursor: 'grab', label: 'Turn' },
            { mode: 'resize', cx: sb.x + sb.width, cy: sb.y + sb.height, cursor: 'nwse-resize', label: 'Resize' },
          ].map((h) => (
            <circle
              key={h.mode}
              cx={h.cx}
              cy={h.cy}
              r={u * 7}
              fill="#fff"
              stroke="#8b5361"
              strokeWidth={u * 2}
              style={{ cursor: h.cursor, touchAction: 'none' }}
              onPointerDown={(e) => start(e, sel, h.mode)}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
            >
              <title>{h.label}</title>
            </circle>
          ))}
        </g>
      )}

      <text x={W / 2} y={H + pad * 0.6} textAnchor="middle" fontSize={u * 12} fill={ink} opacity=".6" pointerEvents="none">
        Print area
      </text>
    </svg>
  );
}

// ----- The popup that picks a picture: one of the customer's designs, or a new upload -----
function PicturePicker({ designs, upload, onPick }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function addFile(file) {
    const problem = checkFile(file) || (/\.pdf$/i.test(file.name) ? 'PDF files can’t be placed in the editor. Please use a PNG, JPG or SVG.' : '');
    if (problem) return setError(problem);
    setBusy(true);
    setError('');
    try {
      const design = await upload(file.name.replace(/\.[^.]+$/, ''), file);
      onPick(design);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <div className="ed-picker">
      <DropZone onFile={addFile}>
        <b>{busy ? 'Uploading…' : 'Upload a new picture'}</b>
        <br />
        <span className="mute sm">PNG, JPG or SVG · 10 MB max · it is also added to My designs</span>
      </DropZone>
      {error && (
        <p className="note bad" role="alert">
          {error}
        </p>
      )}

      <h3 style={{ marginTop: '1rem' }}>Or use one you already have</h3>
      {designs.length === 0 && <p className="mute sm">You have no pictures yet. PDF files can’t be placed here.</p>}
      <div className="ed-picks">
        {designs.map((d) => (
          <button key={d.id} type="button" className="ed-pick" onClick={() => onPick(d)} disabled={busy}>
            <img src={d.preview} alt="" />
            <span className="sm">{d.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
