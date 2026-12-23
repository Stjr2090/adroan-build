'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import BrandLockup from './BrandLockup';
import './launch-hold.css';

// The launch hold (docs/research/LAUNCH-HOLD-SPEC.md): a branded hold at first
// paint until the fonts and the hero photo are genuinely ready. Honest ticks -
// never a percentage. Releases INTO the hero arrival (HeroReveal waits for
// the adroan:hold-release event and starts 240ms later).
const TIMEOUT_MS = 8000;
const CHROME_DELAY_MS = 150;

// Plays once per document. A full reload replays it, which is intended.
let holdPlayed = false;

function decodeImage(img) {
  if (!img) return Promise.resolve();
  if (typeof img.decode === 'function') return img.decode().catch(() => {});
  if (img.complete) return Promise.resolve();
  return new Promise((resolve) => {
    img.addEventListener('load', resolve, { once: true });
    img.addEventListener('error', resolve, { once: true });
  });
}

export default function LaunchHold() {
  const [phase, setPhase] = useState('idle'); // idle | checking | timeout | releasing | done
  const [chrome, setChrome] = useState(false);
  const [ticks, setTicks] = useState([]);
  const [secondTimeout, setSecondTimeout] = useState(false);

  const plateRef = useRef(null);
  const chromeRef = useRef(null);
  const retryRef = useRef(null);
  const controls = useRef({});

  useEffect(() => {
    const root = document.documentElement;

    // Not allowed to run: wrong route, restored scroll, reduced motion, or it
    // already played in this document.
    if (!root.classList.contains('launch-hold') || holdPlayed) {
      root.classList.remove('launch-hold');
      setPhase('done');
      return undefined;
    }
    if (window.__launchHoldFailsafe) {
      clearTimeout(window.__launchHoldFailsafe);
      window.__launchHoldFailsafe = null;
    }

    let released = false;
    let chromeTimer = null;
    let timeoutTimer = null;

    const items = [
      { id: 'fonts', label: 'Loading type', run: () => (document.fonts ? document.fonts.ready : Promise.resolve()), state: 'pending' },
      { id: 'hero', label: 'Loading hero image', run: () => decodeImage(document.querySelector('.hero-photo')), state: 'pending' },
    ];
    setTicks(items.map(({ id, label, state }) => ({ id, label, state })));

    const pending = () => items.filter((item) => item.state === 'pending');

    const lockScroll = () => {
      const width = window.innerWidth - root.clientWidth;
      if (width > 0) root.style.paddingRight = `${width}px`;
      root.classList.add('launch-hold-lock');
    };

    const unlockScroll = () => {
      root.classList.remove('launch-hold-lock');
      root.style.paddingRight = '';
    };

    const release = () => {
      if (released) return;
      released = true;
      holdPlayed = true;
      clearTimeout(chromeTimer);
      clearTimeout(timeoutTimer);
      unlockScroll();
      setPhase('releasing');
      document.dispatchEvent(new CustomEvent('adroan:hold-release'));

      const timeline = gsap.timeline({
        defaults: { ease: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        onComplete: () => {
          // Teardown is atomic: class, scroll lock and overlay all go at once,
          // so no half-torn-down state can leave the page static or locked.
          root.classList.remove('launch-hold');
          root.classList.remove('launch-hold-lock');
          root.style.paddingRight = '';
          setPhase('done');
        },
      });
      // 0-120: meter completes in coral. 0-160: mark exits.
      timeline.to('.launch-hold-fill', { scaleX: 1, transformOrigin: 'left center', duration: 0.12 }, 0);
      if (chromeRef.current) timeline.to(chromeRef.current, { y: -8, opacity: 0, duration: 0.16 }, 0);
      // 120-540: the plate lifts.
      timeline.to(plateRef.current, { yPercent: -100, duration: 0.42 }, 0.12);
    };

    const maybeRelease = () => {
      if (pending().length === 0) release();
    };

    const settle = (item, state) => {
      item.state = state;
      setTicks((prev) => prev.map((tick) => (tick.id === item.id ? { ...tick, state } : tick)));
      maybeRelease();
    };

    const runPending = () => {
      pending().forEach((item) => {
        Promise.resolve()
          .then(() => item.run())
          .then(() => settle(item, 'done'))
          .catch(() => settle(item, 'error'));
      });
    };

    let timedOutOnce = false;
    const armTimeout = () => {
      clearTimeout(timeoutTimer);
      timeoutTimer = setTimeout(() => {
        if (pending().length === 0) {
          release();
          return;
        }
        // A stalled check can never block the page forever: after the second
        // window, release automatically.
        if (timedOutOnce) {
          release();
          return;
        }
        timedOutOnce = true;
        setPhase('timeout');
        setChrome(true);
        lockScroll();
        setSecondTimeout(true);
      }, TIMEOUT_MS);
    };

    // Retry re-runs only the checks that never settled; a fresh 8s window.
    controls.current.retry = () => {
      setPhase('checking');
      setSecondTimeout(false);
      armTimeout();
      runPending();
    };
    controls.current.continueAnyway = () => release();

    chromeTimer = setTimeout(() => {
      setChrome(true);
      lockScroll();
    }, CHROME_DELAY_MS);

    // A live no-preference -> reduce flip ends the hold at once (spec 9).
    const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onReduce = (event) => {
      if (event.matches) release();
    };
    reduceQuery.addEventListener('change', onReduce);

    armTimeout();
    runPending();

    return () => {
      reduceQuery.removeEventListener('change', onReduce);
      clearTimeout(chromeTimer);
      clearTimeout(timeoutTimer);
      // A hold abandoned mid-flight (route change, StrictMode remount, fast
      // refresh) must never leave the document locked or covered.
      unlockScroll();
      root.classList.remove('launch-hold');
      root.classList.remove('launch-hold-lock');
    };
  }, []);

  // Focus Retry when the timeout state appears.
  useEffect(() => {
    if (phase === 'timeout') retryRef.current?.focus();
  }, [phase]);

  if (phase === 'done') return null;

  const ready = ticks.filter((tick) => tick.state !== 'pending').length;
  const statusText =
    phase === 'timeout'
      ? 'The page is taking longer than expected.'
      : ready === 0
        ? 'Preparing the page'
        : ready < ticks.length
          ? `Preparing the page: ${ready} of ${ticks.length} ready`
          : 'Page ready';

  return (
    <div
      className={`launch-hold${chrome ? ' is-chrome' : ''}${phase === 'releasing' ? ' is-releasing' : ''}`}
      aria-busy={phase === 'checking' || phase === 'idle'}
    >
      <div ref={plateRef} className="launch-hold-plate">
        <div className="launch-hold-wash" aria-hidden="true" />
        <div ref={chromeRef} className="launch-hold-chrome">
          <span className="launch-hold-mark"><BrandLockup /></span>
          <div className="launch-hold-meter" role="status" aria-live="polite">
            <span className="launch-hold-ticks" aria-hidden="true">
              {ticks.map((tick) => (
                <i key={tick.id} className="launch-hold-tick" data-state={tick.state} />
              ))}
            </span>
            <span className="launch-hold-rule" aria-hidden="true">
              <span className="launch-hold-sweep" />
              <span className="launch-hold-fill" />
            </span>
            <span className="sr-only">{statusText}</span>
          </div>
        </div>
      </div>

      <div className="launch-hold-timeout" hidden={phase !== 'timeout'}>
        <p className="launch-hold-timeout-copy">The page is taking longer than expected.</p>
        <button ref={retryRef} type="button" className="button launch-hold-retry" onClick={() => controls.current.retry?.()}>
          Retry
        </button>
        {secondTimeout && (
          <a
            className="launch-hold-skip"
            href="#landing"
            onClick={(event) => {
              event.preventDefault();
              controls.current.continueAnyway?.();
            }}
          >
            Continue anyway
          </a>
        )}
      </div>
    </div>
  );
}
