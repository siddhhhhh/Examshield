import { useRef, useEffect } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { Shield, ChevronRight, Lock, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { WordReveal } from "./WordReveal";
import { ParallaxLayer } from "./ParallaxLayer";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const FloatingCard = ({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    gsap.fromTo(
      ref.current,
      { opacity: 0, scale: 0.8, rotateX: 15, y: 20 },
      {
        opacity: 1,
        scale: 1,
        rotateX: 0,
        y: 0,
        duration: 0.8,
        delay,
        ease: "power3.out",
        scrollTrigger: {
          trigger: ref.current,
          start: "top 90%",
          toggleActions: "play none none none",
        },
      }
    );
  }, [delay]);

  return (
    <div ref={ref} className={className} style={{ opacity: 0 }}>
      {children}
    </div>
  );
};

export const HeroSection = () => {
  const navigate = useNavigate();
  const sectionRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const statsRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const visualRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // Mouse-driven 3D tilt for the visual card
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateXSpring = useSpring(useTransform(mouseY, [-200, 200], [8, -8]), { stiffness: 150, damping: 20 });
  const rotateYSpring = useSpring(useTransform(mouseX, [-200, 200], [-8, 8]), { stiffness: 150, damping: 20 });

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left - rect.width / 2);
    mouseY.set(e.clientY - rect.top - rect.height / 2);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  // GSAP scroll-linked animations
  useEffect(() => {
    if (!sectionRef.current) return;

    const ctx = gsap.context(() => {
      // Hero content fades + parallaxes out on scroll
      gsap.to(contentRef.current, {
        y: 120,
        opacity: 0,
        ease: "none",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: "60% top",
          scrub: 1.2,
        },
      });

      // Badge entrance
      if (badgeRef.current) {
        gsap.fromTo(
          badgeRef.current,
          { opacity: 0, y: 30, scale: 0.9 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.7,
            delay: 0.2,
            ease: "power3.out",
          }
        );
      }

      // Stats staggered entrance
      if (statsRef.current) {
        const statItems = statsRef.current.querySelectorAll(".stat-item");
        gsap.fromTo(
          statItems,
          { opacity: 0, x: -20 },
          {
            opacity: 1,
            x: 0,
            stagger: 0.12,
            duration: 0.5,
            delay: 0.6,
            ease: "power2.out",
          }
        );
      }

      // CTA buttons entrance
      if (ctaRef.current) {
        gsap.fromTo(
          ctaRef.current,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            delay: 0.8,
            ease: "power3.out",
          }
        );
      }

      // Visual card entrance with 3D
      if (visualRef.current) {
        gsap.fromTo(
          visualRef.current,
          { opacity: 0, x: 60, rotateY: -12 },
          {
            opacity: 1,
            x: 0,
            rotateY: 0,
            duration: 1,
            delay: 0.4,
            ease: "power3.out",
          }
        );

        // Parallax the visual card on scroll
        gsap.to(visualRef.current, {
          y: 80,
          rotateX: -8,
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top top",
            end: "bottom top",
            scrub: 1.5,
          },
        });
      }

      // 3D grid parallax
      if (gridRef.current) {
        gsap.to(gridRef.current, {
          y: -50,
          opacity: 0,
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top top",
            end: "50% top",
            scrub: 1,
          },
        });
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const stats = [
    { value: "127K+", label: "Exams" },
    { value: "500K+", label: "Students" },
    { value: "99.9%", label: "Uptime" },
  ];

  return (
    <section ref={sectionRef} className="relative overflow-hidden min-h-[100vh] flex items-center">
      {/* Animated background layers with different parallax speeds */}
      <ParallaxLayer speed={0.15} className="absolute inset-0 gradient-hero opacity-[0.03] dark:opacity-[0.08]" >
        <div className="w-full h-full" />
      </ParallaxLayer>

      {/* Depth orbs - parallax at different speeds */}
      <ParallaxLayer speed={0.2} className="absolute top-20 -left-32">
        <div className="w-[500px] h-[500px] bg-primary/5 rounded-full blur-[100px]" />
      </ParallaxLayer>
      <ParallaxLayer speed={-0.15} className="absolute bottom-20 -right-32">
        <div className="w-[400px] h-[400px] bg-accent/5 rounded-full blur-[100px]" />
      </ParallaxLayer>

      {/* 3D grid lines for depth */}
      <div
        ref={gridRef}
        className="absolute inset-0 overflow-hidden opacity-[0.03] dark:opacity-[0.06]"
        style={{ perspective: "1000px" }}
      >
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              linear-gradient(to right, hsl(var(--foreground) / 0.05) 1px, transparent 1px),
              linear-gradient(to bottom, hsl(var(--foreground) / 0.05) 1px, transparent 1px)
            `,
            backgroundSize: "80px 80px",
            transform: "rotateX(60deg) translateY(-50%)",
            transformOrigin: "center top",
          }}
        />
      </div>

      <div
        ref={contentRef}
        className="relative z-10 px-6 pt-16 pb-24 md:pt-24 md:pb-32 max-w-7xl mx-auto w-full"
      >
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left - Text Content */}
          <div style={{ perspective: "1200px" }}>
            <div ref={badgeRef} className="mb-6" style={{ opacity: 0 }}>
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide uppercase bg-primary/10 text-primary border border-primary/20">
                <Shield className="h-3.5 w-3.5" />
                Next-Generation Examination Platform
              </span>
            </div>

            {/* Word-by-word scroll-driven headline reveal */}
            <div className="mb-6">
              <WordReveal
                text="Exam Excellence,"
                as="h1"
                className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight text-foreground leading-[1.1]"
                stagger={0.06}
                delay={0.3}
              />
              <WordReveal
                text="Zero Compromises"
                as="h1"
                className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight text-gradient leading-[1.1]"
                stagger={0.06}
                delay={0.5}
              />
            </div>

            <WordReveal
              text="Fair, tamper-proof testing that survives any disruption. Built for trust, designed for tomorrow."
              as="p"
              className="text-lg md:text-xl text-muted-foreground max-w-lg mb-4"
              stagger={0.02}
              delay={0.45}
            />

            {/* Stats */}
            <div ref={statsRef} className="flex flex-wrap gap-6 mb-8 text-sm">
              {stats.map((stat, i) => (
                <div key={i} className="stat-item flex items-center gap-2" style={{ opacity: 0 }}>
                  <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                  <span className="font-bold text-foreground">{stat.value}</span>
                  <span className="text-muted-foreground">{stat.label}</span>
                </div>
              ))}
            </div>

            <div ref={ctaRef} className="flex flex-wrap gap-4" style={{ opacity: 0 }}>
              <Button
                size="lg"
                className="gradient-primary text-primary-foreground border-0 px-8 text-base h-12 shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition-shadow"
                onClick={() => navigate("/login")}
              >
                Start Free Trial
                <ChevronRight className="ml-1 h-5 w-5" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="px-8 text-base h-12 border-border"
              >
                Watch Demo
              </Button>
            </div>
          </div>

          {/* Right - 3D Interactive Visual */}
          <div
            ref={visualRef}
            className="hidden lg:block relative"
            style={{ perspective: "1200px", opacity: 0 }}
          >
            <motion.div
              style={{ rotateX: rotateXSpring, rotateY: rotateYSpring }}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              className="relative"
            >
              {/* Main card */}
              <div className="card-premium p-6 rounded-2xl relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.03] via-transparent to-accent/[0.03]" />
                <div className="relative z-10">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-3 h-3 rounded-full bg-success animate-pulse" />
                    <span className="text-sm font-medium text-foreground">Live Exam Session</span>
                    <span className="ml-auto text-xs text-muted-foreground font-mono">CS301</span>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 rounded-lg bg-muted">
                      <span className="text-sm text-foreground">Advanced Data Structures</span>
                      <span className="text-xs font-mono text-primary">45:23</span>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {Array.from({ length: 10 }, (_, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, scale: 0 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: 1.2 + i * 0.05, type: "spring", stiffness: 300 }}
                          className={`h-8 rounded-lg flex items-center justify-center text-xs font-medium ${
                            i < 6 ? "bg-primary/10 text-primary" :
                            i === 6 ? "bg-accent/20 text-accent border border-accent/30" :
                            "bg-muted text-muted-foreground"
                          }`}
                        >
                          {i + 1}
                        </motion.div>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 pt-2">
                      <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
                        <motion.div
                          className="h-full rounded-full gradient-primary"
                          initial={{ width: "0%" }}
                          animate={{ width: "60%" }}
                          transition={{ duration: 1.5, delay: 1.2, ease: "easeOut" }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground">60%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating 3D cards */}
              <FloatingCard
                delay={1.3}
                className="absolute -top-4 -right-4 card-premium px-4 py-2.5 rounded-xl shadow-lg"
              >
                <motion.div
                  animate={{ y: [0, -6, 0] }}
                  transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                  className="flex items-center gap-2"
                >
                  <div className="w-2 h-2 rounded-full bg-success" />
                  <span className="text-xs font-medium text-foreground">All Saved ✓</span>
                </motion.div>
              </FloatingCard>

              <FloatingCard
                delay={1.5}
                className="absolute -bottom-4 -left-4 card-premium px-4 py-2.5 rounded-xl shadow-lg"
              >
                <motion.div
                  animate={{ y: [0, 5, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
                  className="flex items-center gap-2"
                >
                  <Lock className="h-3.5 w-3.5 text-primary" />
                  <span className="text-xs font-medium text-foreground">Blockchain Verified</span>
                </motion.div>
              </FloatingCard>

              <FloatingCard
                delay={1.7}
                className="absolute top-1/2 -right-12 card-premium px-3 py-2 rounded-lg shadow-lg"
              >
                <motion.div
                  animate={{ y: [0, -4, 0] }}
                  transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
                  className="flex items-center gap-1.5"
                >
                  <Wifi className="h-3 w-3 text-success" />
                  <span className="text-[10px] font-medium text-foreground">Online</span>
                </motion.div>
              </FloatingCard>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
};
