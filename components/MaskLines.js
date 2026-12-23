'use client';

import { useLayoutEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

// Line-mask text reveal (MOTION-SPECS.md G3): headings wipe up line by line.
// The mask is an overflow-hidden line wrapper SplitText creates; only
// yPercent and opacity animate. Never splits under reduced motion, and waits
// for fonts so the line breaks are the real ones.
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const DUR_SLOW = 0.56;
const STAGGER = 0.06;

let splitInstances = [];
const revealed = new WeakSet();

export default function MaskLines() {
  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger, SplitText);
    const mm = gsap.matchMedia();
    let cancelled = false;

    document.fonts.ready.then(() => {
      if (cancelled) return;
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.utils.toArray('[data-mask-lines]').forEach((el) => {
          SplitText.create(el, {
            type: 'lines',
            mask: 'lines',
            autoSplit: true,
            onSplit(self) {
              splitInstances.push(self);
              if (revealed.has(el)) {
                gsap.set(self.lines, { yPercent: 0, opacity: 1 });
                return undefined;
              }
              const tween = gsap.from(self.lines, {
                yPercent: 110,
                opacity: 0,
                duration: DUR_SLOW,
                ease: EASE,
                // Long headings at 390px get a tighter stagger so the last
                // line does not arrive after the reader has looked past it.
                stagger: self.lines.length > 3 ? 0.04 : STAGGER,
                scrollTrigger: { trigger: el, start: 'top 85%', once: true },
              });
              tween.eventCallback('onComplete', () => revealed.add(el));
              return tween;
            },
          });
        });
      });
    });

    return () => {
      cancelled = true;
      mm.revert();
      splitInstances.forEach((instance) => instance.revert());
      splitInstances = [];
    };
  }, []);

  return null;
}
