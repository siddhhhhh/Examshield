import { useEffect, useRef } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export const useSmoothScroll = () => {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    // Respect user preference for reduced motion
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    try {
      const lenis = new Lenis({
        duration: prefersReducedMotion ? 0.3 : 1,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: "vertical",
        gestureOrientation: "vertical",
        smoothWheel: true,
        touchMultiplier: 2,
        lerp: prefersReducedMotion ? 1 : 0.1,
      });

      lenisRef.current = lenis;

      // Prevent default scroll behavior and use Lenis instead
      const handleWheel = (e: WheelEvent) => {
        // Let Lenis handle the scroll
      };

      // Connect Lenis scroll to GSAP ScrollTrigger
      lenis.on("scroll", () => {
        ScrollTrigger.update();
      });

      // Use RAF callback for smooth animation frame updates
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });

      gsap.ticker.lagSmoothing(0);

      return () => {
        // Cleanup function
        try {
          gsap.ticker.remove((time) => {
            lenis.raf(time * 1000);
          });
          ScrollTrigger.getAll().forEach((t) => t.kill());
          lenis.destroy();
        } catch (e) {
          console.error("Cleanup error:", e);
        }
      };
    } catch (e) {
      console.error("Lenis initialization error:", e);
      return;
    }
  }, []);

  return lenisRef;
};
