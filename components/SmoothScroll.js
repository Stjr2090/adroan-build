'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { lenisRef } from '@/lib/lenis';

gsap.registerPlugin(ScrollTrigger);

export default function SmoothScroll() {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const touch = window.matchMedia('(pointer: coarse)');
    let lenis;
    let tick;
    const stop = () => {
      if (tick) gsap.ticker.remove(tick);
      tick = null;
      lenis?.destroy();
      lenis = null;
      lenisRef.current = null;
    };
    const sync = () => {
      stop();
      if (reduced.matches || touch.matches) return;
      lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
      lenisRef.current = lenis;
      // One ticker for both: Lenis drives the scroll, ScrollTrigger reads it
      // on the same frame, so scrubbed animations never trail the smoothing.
      lenis.on('scroll', ScrollTrigger.update);
      tick = (time) => {
        lenis.raf(time * 1000);
      };
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    };
    sync();
    reduced.addEventListener('change', sync);
    touch.addEventListener('change', sync);
    return () => {
      reduced.removeEventListener('change', sync);
      touch.removeEventListener('change', sync);
      stop();
    };
  }, []);
  return null;
}
