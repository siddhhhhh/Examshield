import { useRef, useEffect, ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

interface ParallaxLayerProps {
  children: ReactNode;
  speed?: number;
  className?: string;
  direction?: "y" | "x";
  rotate?: number;
  scale?: [number, number];
  opacity?: [number, number];
}

export const ParallaxLayer = ({
  children,
  speed = 0.3,
  className = "",
  direction = "y",
  rotate = 0,
  scale,
  opacity,
}: ParallaxLayerProps) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;

    const movement = speed * 200;
    const fromVars: gsap.TweenVars = {
      [direction]: -movement,
    };
    const toVars: gsap.TweenVars = {
      [direction]: movement,
      ease: "none",
      scrollTrigger: {
        trigger: ref.current.parentElement,
        start: "top bottom",
        end: "bottom top",
        scrub: true,
      },
    };

    if (rotate) {
      fromVars.rotation = -rotate;
      toVars.rotation = rotate;
    }

    if (scale) {
      fromVars.scale = scale[0];
      toVars.scale = scale[1];
    }

    if (opacity) {
      fromVars.opacity = opacity[0];
      toVars.opacity = opacity[1];
    }

    gsap.fromTo(ref.current, fromVars, toVars);

    return () => {
      ScrollTrigger.getAll().forEach((t) => {
        if (t.trigger === ref.current?.parentElement) t.kill();
      });
    };
  }, [speed, direction, rotate, scale, opacity]);

  return (
    <div ref={ref} className={`will-change-transform ${className}`}>
      {children}
    </div>
  );
};
