import { useRef, useEffect } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { Wifi, Clock, Lock } from "lucide-react";
import { WordReveal } from "./WordReveal";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const features = [
  {
    icon: Wifi,
    title: "Crash-Proof Sessions",
    description: "Continue exams even when offline. Answers are saved locally and synced automatically when reconnected.",
  },
  {
    icon: Clock,
    title: "Server-Authoritative Timing",
    description: "Tamper-proof countdown controlled server-side. No client manipulation possible.",
  },
  {
    icon: Lock,
    title: "Blockchain Verified",
    description: "Every submission is hashed and anchored to a blockchain for complete audit trail integrity.",
  },
];

const TiltCard = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useSpring(useTransform(mouseY, [-150, 150], [6, -6]), { stiffness: 200, damping: 25 });
  const rotateY = useSpring(useTransform(mouseX, [-150, 150], [-6, 6]), { stiffness: 200, damping: 25 });

  const handleMouse = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left - rect.width / 2);
    mouseY.set(e.clientY - rect.top - rect.height / 2);
  };

  return (
    <motion.div
      style={{ rotateX, rotateY, perspective: "800px" }}
      onMouseMove={handleMouse}
      onMouseLeave={() => { mouseX.set(0); mouseY.set(0); }}
      whileHover={{ y: -8, transition: { duration: 0.25 } }}
      className={`card-premium p-8 rounded-2xl cursor-default relative overflow-hidden group ${className || ""}`}
    >
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-br from-primary/[0.04] via-transparent to-accent/[0.04]" />
      <div className="relative z-10">
        {children}
      </div>
    </motion.div>
  );
};

export const FeaturesSection = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);
  const descRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sectionRef.current || !cardsRef.current) return;

    const ctx = gsap.context(() => {
      // Section label
      if (descRef.current) {
        gsap.fromTo(
          descRef.current,
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            ease: "power2.out",
            scrollTrigger: {
              trigger: descRef.current,
              start: "top 85%",
              toggleActions: "play none none none",
            },
          }
        );
      }

      // Cards staggered entrance tied to scroll
      const cards = cardsRef.current!.querySelectorAll(".feature-card");
      cards.forEach((card, i) => {
        gsap.fromTo(
          card,
          {
            opacity: 0,
            y: 80,
            rotateX: 12,
            scale: 0.92,
          },
          {
            opacity: 1,
            y: 0,
            rotateX: 0,
            scale: 1,
            ease: "power3.out",
            scrollTrigger: {
              trigger: card,
              start: "top 88%",
              end: "top 50%",
              scrub: 1,
            },
          }
        );

        // Subtle continuous parallax per card at different speeds
        gsap.to(card, {
          y: -(10 + i * 8),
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
    <section id="features" ref={sectionRef} className="px-6 py-28 max-w-7xl mx-auto" style={{ perspective: "1200px" }}>
      <div className="text-center mb-14">
        <div ref={descRef} style={{ opacity: 0 }}>
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wide bg-primary/10 text-primary mb-4">
            Why ExamShield
          </span>
        </div>
        <WordReveal
          text="Built for the Real World"
          as="h2"
          className="text-3xl md:text-4xl font-bold text-foreground mb-3"
          scrub
          start="top 85%"
          end="top 60%"
        />
        <WordReveal
          text="Every feature designed to handle the chaos of real exam conditions."
          as="p"
          className="text-muted-foreground text-lg max-w-lg mx-auto"
          scrub
          start="top 82%"
          end="top 58%"
        />
      </div>

      <div ref={cardsRef} className="grid md:grid-cols-3 gap-6">
        {features.map((feature, i) => (
          <div key={i} className="feature-card" style={{ opacity: 0 }}>
            <TiltCard>
              <div className="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center mb-5 group-hover:scale-110 transition-transform duration-300">
                <feature.icon className="h-6 w-6 text-primary-foreground" />
              </div>
              <h3 className="text-xl font-semibold mb-2 text-foreground">
                {feature.title}
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                {feature.description}
              </p>
            </TiltCard>
          </div>
        ))}
      </div>
    </section>
  );
};
