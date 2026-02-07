import { useRef, useEffect, useState } from "react";
import { BarChart3, Globe, Zap, Shield } from "lucide-react";
import { AnimatedCounter } from "@/components/shared/AnimatedCounter";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const stats = [
  { label: "Exams Conducted", value: 127, suffix: "K+", icon: BarChart3 },
  { label: "Students Served", value: 500, suffix: "K+", icon: Globe },
  { label: "Uptime", value: 99.9, suffix: "%", icon: Zap, decimals: 1 },
  { label: "Zero Data Loss", value: 100, suffix: "%", icon: Shield },
];

export const StatsSection = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!sectionRef.current) return;

    const ctx = gsap.context(() => {
      const items = sectionRef.current!.querySelectorAll(".stat-card");

      // Staggered entrance tied to scroll
      items.forEach((item, i) => {
        gsap.fromTo(
          item,
          {
            opacity: 0,
            y: 50,
            scale: 0.9,
          },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            ease: "power3.out",
            scrollTrigger: {
              trigger: item,
              start: "top 88%",
              end: "top 60%",
              scrub: 1,
              onEnter: () => {
                if (i === 0) setIsVisible(true);
              },
            },
          }
        );
      });

      // Slight parallax offset per card
      items.forEach((item, i) => {
        gsap.to(item, {
          y: -(5 + i * 5),
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        });
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section id="stats" ref={sectionRef} className="px-6 py-28 max-w-7xl mx-auto">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
        {stats.map((stat, i) => (
          <div
            key={i}
            className="stat-card space-y-1"
            style={{ opacity: 0, perspective: "600px" }}
          >
            <div className="inline-block">
              <stat.icon className="h-6 w-6 text-primary mx-auto mb-2" />
            </div>
            <div className="text-3xl md:text-4xl font-bold text-gradient">
              {isVisible && <AnimatedCounter to={stat.value} decimals={stat.decimals} />}
              {stat.suffix}
            </div>
            <div className="text-sm text-muted-foreground">{stat.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
};
