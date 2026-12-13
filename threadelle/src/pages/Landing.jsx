import { useEffect } from 'react';

// cards fade up as they scroll into view (see .reveal in landing.css); --d staggers them
const delay = (i) => ({ '--d': i });
import { Link } from 'react-router-dom';
import { Doodle, DoodleField } from '../components/Doodles';
import Icon from '../components/Icon';
import { HOME_PATHS, useAuth } from '../context/AuthContext';
import { GARMENT_INFO, METHOD_INFO } from '../data/catalog';
import usePageStyles from '../hooks/usePageStyles';
import doodlesCss from '../styles/doodles.css?inline';
import landingCss from '../styles/landing.css?inline';

const STYLES = [doodlesCss, landingCss];

// Stickers around the hero (left %, top %, turn, size). The middle is kept clear for the text.
const HERO_DOODLES = [
  ['scissors', 14, 6, 18, 46], ['sparkle', 31, 7, 0, 24], ['heart', 45, 6, -10, 36], ['needle', 57, 6, 24, 50],
  ['button', 70, 7, 0, 32], ['ink', 88, 7, 8, 46], ['spool', 2.6, 30, -12, 40], ['thimble', 97.4, 32, 10, 36],
  ['drop', 97.4, 62, 14, 26], ['tape', 2.6, 66, -6, 40], ['hoop', 6, 94, 8, 44], ['squiggle', 21, 95, 0, 44],
  ['shirt', 37, 94, 12, 40], ['button', 50, 95, 0, 26], ['cushion', 93, 93, -6, 46],
  ['drop', 23, 9, -10, 22], ['button', 38, 9, 0, 22], ['safetypin', 63, 20, 30, 40], ['sparkle', 82, 21, 0, 22],
  ['spool', 97, 47, 16, 36], ['needle', 2.6, 48, -30, 40], ['screen', 60, 87, -8, 42], ['heart', 74, 88, 12, 30],
  ['sparkle', 86, 84, 0, 20], ['squiggle', 79, 95, 0, 40],
];
const CTA_DOODLES = [
  ['spool', 5, 30, -12, 46], ['screen', 12, 76, 8, 50], ['heart', 19, 14, -10, 32], ['sparkle', 24, 86, 0, 22],
  ['scissors', 81, 15, 18, 44], ['ink', 88, 74, -8, 42], ['hoop', 95, 32, 8, 46], ['drop', 76, 86, 14, 24],
];

// The three ways of printing, each with its sticker
const METHOD_DOODLES = { 1: 'screen', 2: 'ink', 3: 'hoop' };
const METHOD_BEST = { 1: 'Team shirts and big batches', 2: 'Photos, gradients and small runs', 3: 'Logos on polos and uniforms' };

const STEPS = [
  ['tshirt', 'Pick a garment', 'Choose the type, colour and how many of each size.'],
  ['upload', 'Add your design', 'Upload a PNG, JPG, SVG or PDF, or reuse one of your saved designs.'],
  ['truck', 'Choose delivery', 'Have it sent by courier, or pick it up at our shop.'],
  ['card', 'Pay your way', 'Pay half now and the rest later, the full amount, or cash when it arrives.'],
];

const FEATURES = [
  ['orders', 'Track every step', 'See your order move from placed to printing to on its way, right from your account.'],
  ['message', 'Chat with our team', 'Every order has its own private chat, so questions and changes never get lost.'],
  ['palette', 'Design check first', 'Our team reviews each new file within 1 business day, before anything is printed.'],
  ['card', 'Flexible payment', 'GCash, card, bank transfer (BDO, BPI, UnionBank) or cash on delivery or pickup.'],
  ['truck', 'Courier or pickup', 'Delivery arrives 3–5 days after printing, or collect your order at our shop.'],
  ['users', 'Orders for groups', 'Schools, companies and organizations can sign up under their own name.'],
];

// An example order card, the way customers see their orders in the app
function OrderPreview() {
  const steps = ['Order placed', 'Printing', 'On the way', 'Delivered'];
  return (
    <div className="l-preview" aria-label="Example of an order in the app">
      <div className="l-preview-head">
        <span className="l-preview-icon">
          <Icon name="polo" size={26} />
        </span>
        <div>
          <b>Order #24 · Polo shirt × 30</b>
          <span className="l-muted">Embroidery · navy · courier</span>
        </div>
        <span className="l-badge">In production</span>
      </div>
      <ol className="l-steps">
        {steps.map((s, i) => (
          <li key={s} className={(i <= 1 ? 'done' : '') + (i === 1 ? ' now' : '')}>
            {s}
          </li>
        ))}
      </ol>
      <div className="l-preview-msg">
        <span className="l-bubble shop">Your logo looks great! We start stitching today.</span>
        <span className="l-bubble me">Thank you, see you soon!</span>
      </div>
    </div>
  );
}

// The public page at "/": what Threadelle does, and buttons to sign up or sign in
export default function Landing() {
  usePageStyles(STYLES);
  const { user } = useAuth();

  useEffect(() => {
    document.title = 'threadelle | Custom shirt printing';
  }, []);

  // show each .reveal block once it scrolls into view
  useEffect(() => {
    const blocks = document.querySelectorAll('.landing .reveal');
    if (!('IntersectionObserver' in window)) {
      blocks.forEach((b) => b.classList.add('in'));
      return undefined;
    }
    const watcher = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            watcher.unobserve(e.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    blocks.forEach((b) => watcher.observe(b));
    return () => watcher.disconnect();
  }, []);

  const actions = user ? (
    <Link className="btn" to={HOME_PATHS[user.role] || '/login'}>
      Go to my dashboard
    </Link>
  ) : (
    <>
      <Link className="btn" to="/create-account">
        Start your order
      </Link>
      <Link className="btn ghost" to="/login">
        Sign in
      </Link>
    </>
  );

  return (
    <div className="landing">
      <header className="l-nav">
        <a className="logo" href="#top">
          threadelle
        </a>
        <nav aria-label="Sections">
          <a href="#garments">Garments</a>
          <a href="#methods">Printing</a>
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
        </nav>
        <div className="l-nav-acts">
          {user ? (
            <Link className="btn s" to={HOME_PATHS[user.role] || '/login'}>
              My dashboard
            </Link>
          ) : (
            <>
              <Link className="l-link" to="/login">
                Sign in
              </Link>
              <Link className="btn s" to="/create-account">
                Create account
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="l-hero" id="top">
          <div className="scene" aria-hidden="true">
            <DoodleField places={HERO_DOODLES} />
          </div>
          <div className="l-hero-text">
            <span className="l-tag">Custom shirt printing</span>
            <h1>
              Your design, printed and <span className="l-stitched">stitched</span> with care.
            </h1>
            <p>Pick a garment, upload your artwork and follow your order from the first print to your doorstep, all in one place.</p>
            <div className="l-acts">{actions}</div>
            <ul className="l-pills">
              <li>Screen print</li>
              <li>DTF print</li>
              <li>Embroidery</li>
            </ul>
          </div>
          <OrderPreview />
        </section>

        {/* Garments */}
        <section className="l-section" id="garments">
          <div className="l-head reveal">
            <span className="l-tag">What we print on</span>
            <h2>Four garments, five colours, sizes S to XL</h2>
          </div>
          <div className="l-grid four">
            {GARMENT_INFO.map((g, i) => (
              <article className="l-card reveal" key={g.id} style={delay(i)}>
                <span className="l-icon">
                  <Icon name={g.icon} size={30} />
                </span>
                <h3>{g.name}</h3>
                <p>{g.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Print methods */}
        <section className="l-section" id="methods">
          <div className="l-head reveal">
            <span className="l-tag">How we print</span>
            <h2>Three ways to bring your design to life</h2>
          </div>
          <div className="l-grid three">
            {METHOD_INFO.map((m, i) => (
              <article className="l-card method reveal" key={m.id} style={delay(i)}>
                <Doodle name={METHOD_DOODLES[m.id]} size={64} turn={m.id === 2 ? 8 : -6} />
                <h3>{m.name}</h3>
                <p>{m.text}</p>
                <p className="l-best">
                  <Icon name="check" /> {METHOD_BEST[m.id]}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="l-section l-how" id="how">
          <div className="l-head reveal">
            <span className="l-tag">How it works</span>
            <h2>Order in 4 easy steps</h2>
          </div>
          <ol className="l-flow">
            {STEPS.map(([icon, title, text], i) => (
              <li key={title} className="reveal" style={delay(i)}>
                <span className="l-num">{i + 1}</span>
                <span className="l-icon">
                  <Icon name={icon} size={24} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Features */}
        <section className="l-section" id="features">
          <div className="l-head reveal">
            <span className="l-tag">Why Threadelle</span>
            <h2>Everything about your order, in one account</h2>
          </div>
          <div className="l-grid three">
            {FEATURES.map(([icon, title, text], i) => (
              <article className="l-card feature reveal" key={title} style={delay(i % 3)}>
                <span className="l-icon">
                  <Icon name={icon} size={22} />
                </span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Call to action */}
        <section className="l-cta reveal">
          <div className="scene" aria-hidden="true">
            <DoodleField places={CTA_DOODLES} />
          </div>
          <h2>Ready to make something?</h2>
          <p>Create your free account and start your first order in minutes.</p>
          <div className="l-acts">{actions}</div>
        </section>
      </main>

      <footer className="l-footer">
        <span className="logo">threadelle</span>
        <span>Custom shirt printing, from design to doorstep</span>
        <span className="l-footer-links">
          <Link to="/login">Sign in</Link>
          <Link to="/create-account">Create account</Link>
        </span>
      </footer>
    </div>
  );
}
