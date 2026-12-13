// Hand-drawn doodles of the shop's tools, each in a 64 x 64 box.
// Lines are brown, "fill" parts are pink or plum (colors in auth.css).
const DOODLES = {
  spool: (
    <>
      <rect className="f-cream" x="16" y="8" width="32" height="8" rx="3" />
      <rect className="f-plum" x="20" y="16" width="24" height="32" />
      <path className="thin" d="M20 24 H44 M20 32 H44 M20 40 H44" />
      <rect className="f-cream" x="16" y="48" width="32" height="8" rx="3" />
      <path d="M44 40 C56 42 58 54 50 58" />
    </>
  ),
  needle: (
    <>
      <path d="M12 52 L50 14" />
      <ellipse className="f-pink" cx="47" cy="17" rx="4" ry="1.6" transform="rotate(-45 47 17)" />
      <path className="thread" d="M47 17 C60 30 30 40 40 52 S22 60 10 44" />
    </>
  ),
  scissors: (
    <>
      <path d="M26 30 L56 12 M26 34 L56 52" />
      <circle className="f-pink" cx="16" cy="24" r="8" />
      <circle className="f-pink" cx="16" cy="40" r="8" />
    </>
  ),
  button: (
    <>
      <circle className="f-plum" cx="32" cy="32" r="20" />
      <circle className="f-pink" cx="26" cy="26" r="3" />
      <circle className="f-pink" cx="38" cy="26" r="3" />
      <circle className="f-pink" cx="26" cy="38" r="3" />
      <circle className="f-pink" cx="38" cy="38" r="3" />
    </>
  ),
  hoop: (
    <>
      <rect className="f-plum" x="27" y="4" width="10" height="8" rx="2" />
      <circle className="ring" cx="32" cy="34" r="24" />
      <circle className="f-cream" cx="32" cy="34" r="19" />
      <path className="stitch f-pink" d="M32 46 C18 37 20 26 26 26 C29 26 31 28 32 30 C33 28 35 26 38 26 C44 26 46 37 32 46Z" />
    </>
  ),
  screen: (
    <>
      <rect className="f-plum" x="6" y="10" width="52" height="38" rx="3" />
      <rect className="f-cream" x="12" y="16" width="40" height="26" />
      <path className="f-pink" d="M32 20 L35 27 L42 27 L36 31 L38 38 L32 34 L26 38 L28 31 L22 27 L29 27 Z" />
      <rect className="f-brown" x="14" y="50" width="36" height="5" rx="2" />
      <rect className="f-cream" x="18" y="54" width="28" height="7" rx="3.5" />
    </>
  ),
  ink: (
    <>
      <rect className="f-cream" x="16" y="16" width="32" height="40" rx="6" />
      <path className="f-pink" d="M16 34 H48 V50 a6 6 0 0 1 -6 6 H22 a6 6 0 0 1 -6 -6Z" />
      <rect className="f-brown" x="13" y="8" width="38" height="10" rx="4" />
      <path className="f-pink" d="M26 18 v8 a3 3 0 0 0 6 0 v-8" />
    </>
  ),
  shirt: (
    <path className="f-pink" d="M22 8 L6 20 L14 32 L20 28 V56 H44 V28 L50 32 L58 20 L42 8 Q32 18 22 8Z" />
  ),
  tape: (
    <>
      <path className="tape-edge" d="M8 50 C8 20 52 12 54 34 C56 50 30 52 30 38" />
      <path className="tape" d="M8 50 C8 20 52 12 54 34 C56 50 30 52 30 38" />
      <path className="ticks" d="M8 50 C8 20 52 12 54 34 C56 50 30 52 30 38" />
    </>
  ),
  cushion: (
    <>
      <path d="M22 26 L14 8 M32 22 L33 4 M42 26 L52 10" />
      <circle className="f-plum" cx="14" cy="8" r="4" />
      <circle className="f-cream" cx="33" cy="4" r="4" />
      <circle className="f-plum" cx="52" cy="10" r="4" />
      <path className="f-pink" d="M8 46 C6 18 58 18 56 46 Z" />
      <path className="thin" d="M32 24 V46 M20 28 C18 36 18 42 19 46 M44 28 C46 36 46 42 45 46" />
      <rect className="f-cream" x="5" y="45" width="54" height="10" rx="4" />
    </>
  ),
  safetypin: (
    <>
      <path d="M14 46 C6 38 14 28 22 36 L50 14" />
      <path d="M22 36 L46 22" />
      <path className="f-plum" d="M44 12 L54 10 L52 20 L46 24 Z" />
      <circle cx="14" cy="42" r="5" />
    </>
  ),
  thimble: (
    <>
      <path className="f-pink" d="M18 52 V30 C18 12 46 12 46 30 V52 Z" />
      <rect className="f-plum" x="14" y="50" width="36" height="8" rx="3" />
      <path className="dots" d="M24 26 h0 M32 22 h0 M40 26 h0 M24 36 h0 M32 32 h0 M40 36 h0 M28 44 h0 M36 44 h0" />
    </>
  ),
  sparkle: <path className="f-cream" d="M32 6 C34 24 40 30 58 32 C40 34 34 40 32 58 C30 40 24 34 6 32 C24 30 30 24 32 6Z" />,
  heart: <path className="stitch f-pink" d="M32 54 C6 36 10 12 22 12 C27 12 30 15 32 20 C34 15 37 12 42 12 C54 12 58 36 32 54Z" />,
  squiggle: <path className="thread" d="M4 40 C14 18 22 54 32 32 S48 12 60 30" />,
  drop: <path className="f-plum" d="M32 6 C40 22 50 32 50 42 a18 18 0 0 1 -36 0 C14 32 24 22 32 6Z" />,
};

// One doodle as a sticker. With left/top it is placed on a .scene (in %), otherwise it sits in the text.
export function Doodle({ name, size, left, top, turn = 0 }) {
  const placed = left !== undefined;
  const style = placed
    ? { left: left + '%', top: top + '%', '--size': size, transform: 'translate(-50%, -50%) rotate(' + turn + 'deg)' }
    : { width: size, height: size, transform: turn ? 'rotate(' + turn + 'deg)' : undefined };
  return (
    <svg className={'doodle d-' + name + (placed ? ' on-scene' : '')} viewBox="0 0 64 64" style={style} aria-hidden="true">
      {/* a fat white copy behind it gives the white sticker edge */}
      <g className="sticker">{DOODLES[name]}</g>
      {DOODLES[name]}
    </svg>
  );
}

// Many doodles scattered over a background. places = [[name, left %, top %, turn, size], ...]
export function DoodleField({ places }) {
  return places.map(([name, left, top, turn, size], i) => <Doodle key={i} name={name} left={left} top={top} turn={turn} size={size} />);
}
