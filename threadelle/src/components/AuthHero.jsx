import { DoodleField } from './Doodles';

// Where each doodle sits (left %, top %, turn in degrees, size). The name's corner is kept clear.
// The size grows a little on big screens (see .doodle.on-scene in doodles.css).
const PLACES = [
  ['spool', 5, 7, -12, 58], ['scissors', 19, 5, 18, 54], ['sparkle', 31, 12, 0, 30], ['ink', 41, 6, 8, 52], ['heart', 53, 10, -10, 44],
  ['needle', 64, 5, 24, 60], ['button', 76, 9, 0, 40], ['screen', 87, 6, -8, 62], ['drop', 96, 14, 14, 30],
  ['thimble', 3, 30, 10, 44], ['tape', 15, 25, -6, 58], ['shirt', 29, 27, 12, 50], ['squiggle', 42, 24, 0, 56],
  ['hoop', 52, 34, -10, 62], ['sparkle', 47, 50, 0, 24], ['safetypin', 51, 66, 30, 54], ['cushion', 95, 32, -6, 56],
  ['button', 97, 56, 0, 30], ['spool', 94, 76, 16, 50], ['shirt', 4, 70, -14, 52], ['ink', 15, 80, -10, 48], ['needle', 27, 72, -30, 56],
  ['heart', 38, 84, 12, 40], ['scissors', 49, 86, -24, 54], ['screen', 61, 90, 6, 58], ['drop', 72, 92, -10, 28], ['tape', 82, 90, 10, 56],
  ['sparkle', 6, 50, 0, 26], ['squiggle', 33, 92, 0, 50], ['button', 22, 92, 0, 32], ['thimble', 89, 92, -8, 40], ['hoop', 6, 92, 8, 46],
];

// The Sign in and Create account background: the shop's tools doodled all over the pink,
// and on the left the shop's name, what it does, and its three ways of printing.
export default function AuthHero() {
  return (
    <>
      <div className="scene" aria-hidden="true">
        <DoodleField places={PLACES} />
      </div>

      <section className="hero">
        <h1 className="logo">Threadelle</h1>
        <p>Custom shirt printing, from design to doorstep.</p>
        <ul className="hero-methods">
          <li>Screen print</li>
          <li>DTF print</li>
          <li>Embroidery</li>
        </ul>
      </section>
    </>
  );
}
