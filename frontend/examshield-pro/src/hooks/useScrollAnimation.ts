import { useEffect, useRef, RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

interface ScrollAnimationOptions {
  trigger?: RefObject<HTMLElement>;
  start?: string;
  end?: string;
  scrub?: boolean | number;
  pin?: boolean;
  markers?: boolean;
  onEnter?: () => void;
}

export const useScrollTimeline = (
  options: ScrollAnimationOptions = {}
) => {
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const triggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trigger = options.trigger?.current || triggerRef.current;
    if (!trigger) return;

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger,
        start: options.start || "top 80%",
        end: options.end || "bottom 20%",
        scrub: options.scrub ?? 1,
        pin: options.pin || false,
        markers: options.markers || false,
        onEnter: options.onEnter,
      },
    });

    timelineRef.current = tl;

    return () => {
      tl.kill();
    };
  }, []);

  return { timelineRef, triggerRef };
};

export const useParallax = (
  ref: RefObject<HTMLElement>,
  speed: number = 0.5,
  direction: "y" | "x" = "y"
) => {
  useEffect(() => {
    if (!ref.current) return;

    const movement = speed * 100;

    gsap.fromTo(
      ref.current,
      { [direction]: -movement },
      {
        [direction]: movement,
        ease: "none",
        scrollTrigger: {
          trigger: ref.current,
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      }
    );

    return () => {
      ScrollTrigger.getAll().forEach((t) => {
        if (t.vars.trigger === ref.current) t.kill();
      });
    };
  }, [ref, speed, direction]);
};
