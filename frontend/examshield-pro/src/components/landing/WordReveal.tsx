import { useRef, useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

interface WordRevealProps {
  text: string;
  className?: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  delay?: number;
  stagger?: number;
  scrub?: boolean;
  start?: string;
  end?: string;
}

export const WordReveal = ({
  text,
  className = "",
  as: Tag = "h1",
  delay = 0,
  stagger = 0.04,
  scrub = false,
  start = "top 85%",
  end = "top 30%",
}: WordRevealProps) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const words = containerRef.current.querySelectorAll(".word-reveal-word");

    if (scrub) {
      gsap.fromTo(
        words,
        {
          opacity: 0.15,
          y: 12,
          filter: "blur(3px)",
        },
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          stagger: 0.05,
          ease: "none",
          scrollTrigger: {
            trigger: containerRef.current,
            start,
            end,
            scrub: 1,
          },
        }
      );
    } else {
      gsap.fromTo(
        words,
        {
          opacity: 0,
          y: 20,
          filter: "blur(4px)",
        },
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration: 0.6,
          stagger,
          delay,
          ease: "power3.out",
          scrollTrigger: {
            trigger: containerRef.current,
            start,
            toggleActions: "play none none none",
          },
        }
      );
    }

    return () => {
      ScrollTrigger.getAll().forEach((t) => {
        if (t.vars.trigger === containerRef.current) t.kill();
      });
    };
  }, [text, delay, stagger, scrub, start, end]);

  const words = text.split(" ");

  return (
    <div ref={containerRef}>
      <Tag className={className}>
        {words.map((word, i) => (
          <span
            key={i}
            className="word-reveal-word inline-block mr-[0.3em] will-change-transform"
            style={{ opacity: 0 }}
          >
            {word}
          </span>
        ))}
      </Tag>
    </div>
  );
};
