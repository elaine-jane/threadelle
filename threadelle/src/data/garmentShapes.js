// The drawings used by components/GarmentMockup.jsx. Every garment has a front and a back,
// drawn on a 240 x 260 canvas.
//   body  = the outline (filled with the chosen colour)
//   inner = the inside of the neck (a darker shade)
//   seams = thin lines: seams, pockets, cuffs...
//   parts = pieces that lie on top of the body, like a collar or a hood
//   dots  = buttons [x, y]
//   print = where the artwork goes { x, y, width, height, turn }

const SHORT_SLEEVES = 'L50 38 L12 86 L45 114 L62 97 L62 238 Q120 246 178 238 L178 97 L195 114 L228 86 L190 38 L156 26';
const SHORT_SEAMS = ['M66 33 Q55 62 62 97', 'M174 33 Q185 62 178 97', 'M17 80 L50 108', 'M223 80 L190 108', 'M62 231 Q120 239 178 231'];
const SHORT_SLEEVE_PRINT = { x: 29, y: 62, width: 24, height: 24, turn: 38 };
const BACK_PRINT = { x: 82, y: 62, width: 76, height: 104 };

const TSHIRT = {
  front: {
    body: `M84 26 ${SHORT_SLEEVES} Q120 66 84 26Z`,
    inner: 'M84 26 Q120 66 156 26 Q120 40 84 26Z',
    seams: [...SHORT_SEAMS, 'M78 28 Q120 76 162 28'],
    print: { x: 83, y: 74, width: 74, height: 96 },
  },
  back: {
    body: `M84 26 ${SHORT_SLEEVES} Q120 40 84 26Z`,
    seams: [...SHORT_SEAMS, 'M78 28 Q120 47 162 28'],
    print: BACK_PRINT,
  },
};

const POLO = {
  front: {
    body: `M84 26 ${SHORT_SLEEVES} Q120 50 84 26Z`,
    inner: 'M86 24 Q120 14 154 24 L120 58Z',
    seams: [...SHORT_SEAMS, 'M113 54 L113 92 L127 92 L127 54'],
    parts: ['M86 22 Q78 30 76 38 L102 62 L120 52 Q98 42 86 22Z', 'M154 22 Q162 30 164 38 L138 62 L120 52 Q142 42 154 22Z'],
    dots: [[120, 64], [120, 75], [120, 86]],
    print: { x: 83, y: 98, width: 74, height: 90 },
  },
  back: {
    body: `M84 26 ${SHORT_SLEEVES} Q120 36 84 26Z`,
    seams: SHORT_SEAMS,
    parts: ['M86 20 Q120 12 154 20 L165 36 Q120 50 75 36Z'],
    print: BACK_PRINT,
  },
};

const LONG_SLEEVES = 'L54 42 Q42 48 38 64 L12 206 L40 214 L62 112 L62 238 Q120 244 178 238 L178 112 L200 214 L228 206 L202 64 Q198 48 186 42';
const LONG_SEAMS = ['M68 38 Q56 70 62 112', 'M172 38 Q184 70 178 112', 'M14 195 L42 203', 'M226 195 L198 203', 'M62 226 Q120 232 178 226'];

const HOODIE = {
  front: {
    body: `M82 34 ${LONG_SLEEVES} L158 34 Q120 60 82 34Z`,
    inner: 'M92 26 Q120 6 148 26 Q146 54 120 66 Q94 54 92 26Z',
    seams: [...LONG_SEAMS, 'M84 172 L156 172 L168 212 L168 227 M84 172 L72 212 L72 227'],
    parts: ['M120 4 Q84 4 78 38 Q92 66 120 76 Q148 66 162 38 Q156 4 120 4Z M120 16 Q144 18 146 36 Q140 54 120 64 Q100 54 94 36 Q96 18 120 16Z'],
    cords: ['M109 69 L107 98', 'M131 69 L133 98'],
    print: { x: 85, y: 102, width: 70, height: 64 },
  },
  back: {
    body: `M82 34 ${LONG_SLEEVES} L158 34 Q120 30 82 34Z`,
    seams: LONG_SEAMS,
    parts: ['M82 30 Q120 8 158 30 Q164 66 120 88 Q76 66 82 30Z'],
    print: { x: 82, y: 98, width: 76, height: 100 },
  },
};
HOODIE.front.sleeve = { x: 32, y: 84, width: 22, height: 26, turn: 11 };

const RAGLAN = ['M80 29 Q76 72 62 97', 'M160 29 Q164 72 178 97', 'M17 80 L50 108', 'M223 80 L190 108', 'M62 231 Q120 239 178 231'];

const JERSEY = {
  front: {
    body: `M84 26 ${SHORT_SLEEVES} L120 66Z`,
    inner: 'M84 26 L120 66 L156 26 Q120 40 84 26Z',
    seams: [...RAGLAN, 'M77 28 L120 76 L163 28'],
    print: { x: 83, y: 84, width: 74, height: 96 },
  },
  back: {
    body: `M84 26 ${SHORT_SLEEVES} Q120 40 84 26Z`,
    seams: [...RAGLAN, 'M78 28 Q120 47 162 28'],
    print: BACK_PRINT,
  },
};

// The numbers are the garment ids of data/catalog.js
const SHAPES = { 1: TSHIRT, 2: POLO, 3: HOODIE, 4: JERSEY };

export const shapeOf = (garmentId, side) => (SHAPES[garmentId] || TSHIRT)[side];

// Which side of the garment shows this print location
export const sideOf = (location) => (location === 'Back' ? 'back' : 'front');

// Where the artwork goes on this side, or null when nothing is printed here
export function printAreaOf(garmentId, location, side) {
  if (sideOf(location) !== side) return null;
  const shape = shapeOf(garmentId, side);
  return location === 'Sleeve' ? shape.sleeve || SHORT_SLEEVE_PRINT : shape.print;
}

// ----- Where the customer put the artwork inside the print area -----
// placement = { x, y, size }, all from 0 to 1:
//   size = how big the artwork is (1 = fills the print area, 0.3 = smallest)
//   x, y = where it sits in the space left over (0 = left/top edge, 1 = right/bottom edge)
// null means the standard spot: full size, centred at the top.
export const DEFAULT_PLACEMENT = { x: 0.5, y: 0, size: 1 };
export const MIN_SIZE = 0.3;

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));

export function cleanPlacement(p) {
  const d = { ...DEFAULT_PLACEMENT, ...(p || {}) };
  return { x: clamp(d.x, 0, 1), y: clamp(d.y, 0, 1), size: clamp(d.size, MIN_SIZE, 1) };
}

// The box the artwork is drawn in, always inside the print area
export function artBoxOf(area, placement) {
  const p = cleanPlacement(placement);
  const width = area.width * p.size;
  const height = area.height * p.size;
  return { x: area.x + p.x * (area.width - width), y: area.y + p.y * (area.height - height), width, height };
}

// A short line for the shop, e.g. "70% size · left · middle"
export function placementText(placement) {
  if (!placement) return 'Standard position (full size, centred at the top)';
  const p = cleanPlacement(placement);
  const across = p.x < 0.34 ? 'left' : p.x > 0.66 ? 'right' : 'centre';
  const down = p.y < 0.34 ? 'top' : p.y > 0.66 ? 'bottom' : 'middle';
  return 'Placed by customer: ' + Math.round(p.size * 100) + '% size · ' + across + ' · ' + down + ' of the print area';
}

// ----- Layouts from the design editor (several pictures on every part of the garment) -----
// The garment parts a layout can print on. "left" and "right" are the wearer's own,
// so on the front view the right sleeve is on the left of the picture.
export const PARTS = [
  { id: 'front', label: 'Front', side: 'front' },
  { id: 'back', label: 'Back', side: 'back' },
  { id: 'left_sleeve', label: 'Left sleeve', side: 'front' },
  { id: 'right_sleeve', label: 'Right sleeve', side: 'front' },
];
export const partOf = (id) => PARTS.find((p) => p.id === id) || PARTS[0];

// The print area of one part of this garment
export function partAreaOf(garmentId, part) {
  const front = shapeOf(garmentId, 'front');
  if (part === 'back') return shapeOf(garmentId, 'back').print;
  if (part === 'front') return front.print;
  const right = front.sleeve || SHORT_SLEEVE_PRINT; // drawn on the left of the picture
  if (part === 'right_sleeve') return right;
  return { ...right, x: 240 - right.x - right.width, turn: -(right.turn || 0) }; // mirror image
}

// layer = { x, y, w, h, rotation }: centre and size as parts of the print area (see design_layers)
// Answers the picture's box in drawing units, before turning, plus its centre.
export function layerBoxOf(area, layer) {
  const width = layer.w * area.width;
  const height = layer.h * area.height;
  const cx = area.x + layer.x * area.width;
  const cy = area.y + layer.y * area.height;
  return { x: cx - width / 2, y: cy - height / 2, width, height, cx, cy };
}
