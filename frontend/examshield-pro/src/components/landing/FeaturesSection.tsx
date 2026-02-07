import { useRef, useEffect } from "react";
import { motion, useMotionValue, useTransform } from "framer-motion";
import { Wifi, Clock, Lock, Shield, Zap, Globe } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const features = [
  {
    icon: Wifi,
    title: "Crash-Proof Sessions",
    description: "Continue exams even when offline. Answers are saved locally and synced automatically.",
    gradient: "from-success/20 to-success/5",
    iconColor: "text-success",
  },
  {
    icon: Clock,
    title: "Smart Timer Persistence",
    description: "Timer pauses on app crashes and resumes with grace period logic on reload.",
    gradient: "from-primary/20 to-primary/5",
    iconColor: "text-primary",
  },
  {
    icon: Lock,
    title: "Blockchain Verified",
    description: "Every submission is hashed and anchored for complete audit trail integrity.",
    gradient: "from-accent/20 to-accent/5",
    iconColor: "text-accent",
  },
  {
    icon: Shield,
    title: "Tamper-Proof Security",
    description: "Advanced proctoring and anti-cheat measures protect exam integrity.",
    gradient: "from-secondary/20 to-secondary/5",
    iconColor: "text-secondary",
  },
  {
    icon: Zap,
    title: "Real-Time Monitoring",
    description: "Instructors see live progress, connection status, and integrity alerts.",
    gradient: "from-warning/20 to-warning/5",
    iconColor: "text-warning",
  },
  {
    icon: Globe,
    title: "Global Scale Ready",
    description: "Built to handle millions of concurrent test-takers without breaking a sweat.",
    gradient: "from-primary/20 to-primary/5",
    iconColor: "text-primary",
  },
];

export const FeaturesSection = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sectionRef.current || !cardsRef.current) return;

    const ctx = gsap.context(() => {
      // Cards staggered entrance tied to scroll
      const cards = cardsRef.current!.querySelectorAll(".feature-card");
      cards.forEach((card, i) => {
        gsap.fromTo(
          card,
          {
            opacity: 0,
            y: 60,
            scale: 0.95,
          },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            ease: "power3.out",
            scrollTrigger: {
              trigger: card,
              start: "top 88%",
              end: "top 60%",
              scrub: 1,
            },
          }
        );

        // Subtle continuous parallax per card at different speeds
        gsap.to(card, {
          y: -(8 + i * 5),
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
    <section id="features" ref={sectionRef} className="px-6 py-32 max-w-7xl mx-auto relative">
      {/* Enhanced background decoration with animated orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div 
          className="absolute top-1/4 -left-64 w-96 h-96 bg-primary/5 rounded-full blur-[100px]"
          animate={{ 
            x: [0, 50, 0],
            y: [0, 30, 0],
            scale: [1, 1.2, 1],
          }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div 
          className="absolute bottom-1/4 -right-64 w-96 h-96 bg-accent/5 rounded-full blur-[100px]"
          animate={{ 
            x: [0, -50, 0],
            y: [0, -30, 0],
            scale: [1, 1.3, 1],
          }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        />
      </div>

      <div className="relative z-10">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <motion.span
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wide bg-primary/10 text-primary border border-primary/20 mb-6"
          >
            Why ExamShield
          </motion.span>
          <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-4">
            Built for the{" "}
            <span className="text-gradient">Real World</span>
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Every feature designed to handle the chaos of real exam conditions.
            No more lost answers. No more unfair disruptions.
          </p>
        </motion.div>

        {/* Features Grid with enhanced cards */}
        <div ref={cardsRef} className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, i) => {
            // Mouse tilt effect hooks
            const cardRef = useRef<HTMLDivElement>(null);
            const mouseX = useMotionValue(0);
            const mouseY = useMotionValue(0);
            const rotateX = useTransform(mouseY, [-100, 100], [8, -8]);
            const rotateY = useTransform(mouseX, [-100, 100], [-8, 8]);

            const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
              if (!cardRef.current) return;
              const rect = cardRef.current.getBoundingClientRect();
              const centerX = rect.left + rect.width / 2;
              const centerY = rect.top + rect.height / 2;
              mouseX.set((e.clientX - centerX) / 5);
              mouseY.set((e.clientY - centerY) / 5);
            };

            const handleMouseLeave = () => {
              mouseX.set(0);
              mouseY.set(0);
            };

            return (
              <div key={i} className="feature-card group" style={{ opacity: 0 }}>
                <motion.div
                  ref={cardRef}
                  style={{
                    rotateX,
                    rotateY,
                    transformStyle: "preserve-3d",
                    perspective: 1000,
                  }}
                  whileHover={{ y: -12, scale: 1.03 }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                  onMouseMove={handleMouseMove}
                  onMouseLeave={handleMouseLeave}
                  className="h-full p-8 rounded-2xl border border-border/50 bg-card/40 backdrop-blur-xl relative overflow-hidden cursor-default shadow-lg group-hover:shadow-2xl transition-shadow duration-500"
                >
                  {/* Animated gradient overlay */}
                  <motion.div 
                    className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 transition-opacity duration-500`}
                    whileHover={{ opacity: 1 }}
                  />
                  
                  {/* Enhanced shine effect */}
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 overflow-hidden">
                    <motion.div 
                      className="absolute inset-0 bg-gradient-to-r from-transparent via-primary-foreground/10 to-transparent"
                      initial={{ x: "-100%" }}
                      whileHover={{ x: "100%" }}
                      transition={{ duration: 0.8, ease: "easeInOut" }}
                    />
                  </div>

                  {/* Glow border on hover */}
                  <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                    <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${feature.gradient} blur-xl opacity-30`} />
                  </div>

                  <div className="relative z-10" style={{ transform: "translateZ(20px)" }}>
                    <motion.div 
                      className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center mb-6 shadow-lg relative overflow-hidden`}
                      whileHover={{ 
                        scale: 1.15, 
                        rotate: [0, -5, 5, 0],
                        transition: { duration: 0.5 }
                      }}
                    >
                      {/* Icon background glow */}
                      <motion.div 
                        className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} blur-lg`}
                        animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0.8, 0.5] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      />
                      <feature.icon className={`h-7 w-7 ${feature.iconColor} relative z-10`} />
                    </motion.div>
                    <motion.h3 
                      className="text-xl font-bold mb-3 text-foreground group-hover:text-gradient transition-all"
                      whileHover={{ x: 2 }}
                    >
                      {feature.title}
                    </motion.h3>
                    <p className="text-muted-foreground leading-relaxed">
                      {feature.description}
                    </p>
                  </div>

                  {/* 3D depth accent */}
                  <div 
                    className="absolute bottom-0 right-0 w-32 h-32 bg-gradient-to-tl from-primary/5 to-transparent rounded-tl-full opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                    style={{ transform: "translateZ(-10px)" }}
                  />
                </motion.div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
