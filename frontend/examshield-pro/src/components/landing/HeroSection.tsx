import { useRef, useEffect } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { Shield, ChevronRight, Lock, Wifi, Sparkles, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { InteractiveGrid } from "./InteractiveGrid";
import { Boxes } from "@/components/ui/background-boxes";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export const HeroSection = () => {
  const navigate = useNavigate();
  const sectionRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const visualRef = useRef<HTMLDivElement>(null);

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
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="relative overflow-hidden min-h-[100vh] flex items-center">
      {/* Dynamic animated background with mesh gradient */}
      <div className="absolute inset-0 gradient-mesh" />
      <div className="absolute inset-0 bg-gradient-to-br from-background via-background/95 to-background/90" />
      
      {/* Background Boxes */}
      <Boxes className="opacity-[0.08]" />

      {/* Interactive grid - pointer events enabled for interactivity */}
      <div className="absolute inset-0" style={{ pointerEvents: 'auto' }}>
        <InteractiveGrid />
      </div>

      {/* Enhanced floating orbs with 3D depth */}
      <motion.div
        animate={{
          scale: [1, 1.3, 1],
          opacity: [0.2, 0.5, 0.2],
          rotateZ: [0, 180, 360],
        }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-20 -left-32 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[120px]"
        style={{ filter: 'blur(120px)' }}
      />
      <motion.div
        animate={{
          scale: [1, 1.4, 1],
          opacity: [0.15, 0.4, 0.15],
          rotateZ: [360, 180, 0],
        }}
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut", delay: 2 }}
        className="absolute bottom-20 -right-32 w-[500px] h-[500px] bg-accent/10 rounded-full blur-[100px]"
        style={{ filter: 'blur(100px)' }}
      />
      <motion.div
        animate={{
          scale: [1, 1.2, 1],
          opacity: [0.1, 0.3, 0.1],
          rotateZ: [0, 90, 180],
        }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-secondary/10 rounded-full blur-[150px]"
        style={{ filter: 'blur(150px)' }}
      />

      <div
        ref={contentRef}
        className="relative z-10 px-6 pt-16 pb-24 md:pt-24 md:pb-32 max-w-7xl mx-auto w-full"
      >
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          {/* Left - Text Content */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Badge with enhanced glow */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ scale: 1.05, y: -2 }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold tracking-wide uppercase bg-gradient-to-r from-primary/10 via-accent/10 to-primary/10 text-primary border border-primary/20 mb-8 shadow-lg shadow-primary/10 animate-gradient cursor-default"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
              >
                <Sparkles className="h-3.5 w-3.5" />
              </motion.div>
              Next-Generation Examination Platform
            </motion.div>

            {/* Headline with staggered word animation */}
            <motion.h1
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.8 }}
              className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tight text-foreground leading-[1.05] mb-4"
            >
              {["Exam", "Excellence,"].map((word, i) => (
                <motion.span
                  key={i}
                  initial={{ opacity: 0, y: 30, rotateX: 90 }}
                  animate={{ opacity: 1, y: 0, rotateX: 0 }}
                  transition={{ 
                    delay: 0.4 + i * 0.1, 
                    duration: 0.8,
                    ease: [0.22, 1, 0.36, 1]
                  }}
                  className="inline-block mr-[0.3em]"
                  style={{ transformOrigin: "bottom" }}
                >
                  {word}
                </motion.span>
              ))}
              <br />
              <motion.span
                initial={{ opacity: 0, y: 30, backgroundPosition: "0% 50%" }}
                animate={{ 
                  opacity: 1, 
                  y: 0,
                  backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"],
                }}
                transition={{ 
                  opacity: { delay: 0.6, duration: 0.8 },
                  y: { delay: 0.6, duration: 0.8, ease: [0.22, 1, 0.36, 1] },
                  backgroundPosition: { 
                    duration: 5, 
                    repeat: Infinity, 
                    ease: "linear" 
                  }
                }}
                className="text-gradient inline-block"
                style={{ backgroundSize: "200% 200%" }}
              >
                Zero Compromises
              </motion.span>
            </motion.h1>

            {/* Subheadline */}
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.8 }}
              className="text-lg md:text-xl text-muted-foreground max-w-lg mb-8 leading-relaxed"
            >
              Fair, tamper-proof testing that survives any disruption. 
              Built for trust, designed for tomorrow.
            </motion.p>

            {/* Stats Row */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="flex flex-wrap gap-8 mb-10"
            >
              {[
                { value: "127K+", label: "Exams" },
                { value: "500K+", label: "Students" },
                { value: "99.9%", label: "Uptime" },
              ].map((stat, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.6 + i * 0.1 }}
                  className="flex items-center gap-2"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  <span className="font-bold text-foreground">{stat.value}</span>
                  <span className="text-muted-foreground text-sm">{stat.label}</span>
                </motion.div>
              ))}
            </motion.div>

            {/* CTAs with enhanced animations */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="flex flex-wrap gap-4"
            >
              <motion.div
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.98 }}
              >
                <Button
                  size="lg"
                  className="relative gradient-primary text-primary-foreground border-0 px-8 text-base h-14 rounded-xl shadow-lg shadow-primary/25 hover:shadow-2xl hover:shadow-primary/40 transition-all group overflow-hidden"
                  onClick={() => navigate("/login")}
                >
                  {/* Animated background shine */}
                  <motion.div
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                    initial={{ x: "-100%" }}
                    whileHover={{ x: "100%" }}
                    transition={{ duration: 0.6, ease: "easeInOut" }}
                  />
                  <span className="relative z-10 flex items-center">
                    Start Free Trial
                    <ChevronRight className="ml-1 h-5 w-5 group-hover:translate-x-1 transition-transform" />
                  </span>
                </Button>
              </motion.div>
              <motion.div
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.98 }}
              >
                <Button
                  size="lg"
                  variant="outline"
                  className="px-8 text-base h-14 rounded-xl border-border hover:bg-muted/50 hover:border-primary/30 transition-all group backdrop-blur-sm"
                >
                  <Play className="mr-2 h-4 w-4 group-hover:scale-110 transition-transform" />
                  Watch Demo
                </Button>
              </motion.div>
            </motion.div>
          </motion.div>

          {/* Right - Enhanced 3D Interactive Visual */}
          <div
            ref={visualRef}
            className="hidden lg:block relative"
            style={{ perspective: "1500px", opacity: 0 }}
          >
            <motion.div
              style={{ 
                rotateX: rotateXSpring, 
                rotateY: rotateYSpring,
                transformStyle: "preserve-3d",
              }}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              className="relative"
            >
              {/* Main card with premium glassmorphism */}
              <motion.div
                className="relative p-1 rounded-3xl bg-gradient-to-br from-primary/30 via-border to-accent/30"
                whileHover={{ scale: 1.02 }}
                transition={{ duration: 0.3 }}
              >
                <div className="bg-card/95 backdrop-blur-2xl rounded-[22px] p-6 relative overflow-hidden shadow-2xl">
                  {/* Animated gradient overlay */}
                  <motion.div 
                    className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-accent/10"
                    animate={{ 
                      backgroundPosition: ["0% 0%", "100% 100%", "0% 0%"],
                    }}
                    transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                    style={{ backgroundSize: "200% 200%" }}
                  />
                  
                  <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-5">
                      <motion.div 
                        className="w-3 h-3 rounded-full bg-success"
                        animate={{ scale: [1, 1.2, 1], opacity: [1, 0.7, 1] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      />
                      <span className="text-sm font-medium text-foreground">Live Exam Session</span>
                      <span className="ml-auto text-xs text-muted-foreground font-mono bg-muted/80 px-2 py-0.5 rounded backdrop-blur-sm">CS301</span>
                    </div>
                    
                    <div className="space-y-4">
                      <motion.div 
                        className="flex items-center justify-between p-4 rounded-xl bg-gradient-to-br from-muted/70 to-muted/50 border border-border/50 backdrop-blur-sm"
                        whileHover={{ scale: 1.02, y: -2 }}
                        transition={{ duration: 0.2 }}
                      >
                        <span className="text-sm font-medium text-foreground">Advanced Data Structures</span>
                        <motion.span 
                          className="text-lg font-mono font-bold text-gradient"
                          animate={{ scale: [1, 1.05, 1] }}
                          transition={{ duration: 1, repeat: Infinity }}
                        >
                          45:23
                        </motion.span>
                      </motion.div>
                      
                      <div className="grid grid-cols-5 gap-2">
                        {Array.from({ length: 10 }, (_, i) => (
                          <motion.div
                            key={i}
                            initial={{ opacity: 0, scale: 0, rotateY: -90 }}
                            animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                            transition={{ 
                              delay: 1.2 + i * 0.05, 
                              type: "spring", 
                              stiffness: 300,
                              damping: 20 
                            }}
                            whileHover={{ 
                              scale: 1.1, 
                              y: -4,
                              boxShadow: i < 7 
                                ? "0 8px 20px hsl(var(--primary) / 0.3)" 
                                : "0 8px 20px hsl(var(--accent) / 0.3)",
                              transition: { duration: 0.2 }
                            }}
                            className={`h-10 rounded-lg flex items-center justify-center text-xs font-semibold transition-all duration-300 cursor-pointer ${
                              i < 6 
                                ? "bg-gradient-to-br from-primary/20 to-primary/10 text-primary border border-primary/30" 
                                : i === 6 
                                  ? "bg-gradient-to-br from-accent/30 to-accent/20 text-accent border-2 border-accent/50 scale-110 shadow-lg shadow-accent/20" 
                                  : "bg-muted/60 text-muted-foreground hover:bg-muted border border-border/30"
                            }`}
                            style={{ transformStyle: "preserve-3d" }}
                          >
                            {i + 1}
                          </motion.div>
                        ))}
                      </div>
                      
                      <div className="flex items-center gap-3 pt-2">
                        <div className="h-2.5 flex-1 rounded-full bg-muted/50 overflow-hidden backdrop-blur-sm border border-border/30">
                          <motion.div
                            className="h-full rounded-full gradient-primary"
                            initial={{ width: "0%" }}
                            animate={{ width: "60%" }}
                            transition={{ duration: 1.5, delay: 1.2, ease: "easeOut" }}
                          />
                        </div>
                        <span className="text-xs font-medium text-muted-foreground">60%</span>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Enhanced floating accent cards with 3D depth */}
              <motion.div
                initial={{ opacity: 0, y: 20, x: 20, rotateZ: -10 }}
                animate={{ opacity: 1, y: 0, x: 0, rotateZ: 0 }}
                transition={{ delay: 1.3, type: "spring" }}
                className="absolute -top-6 -right-6"
                style={{ transformStyle: "preserve-3d" }}
              >
                <motion.div
                  animate={{ 
                    y: [0, -10, 0],
                    rotateZ: [0, 5, 0],
                  }}
                  transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                  className="p-3 rounded-xl bg-card/95 border border-border shadow-2xl backdrop-blur-md"
                  whileHover={{ scale: 1.1, rotateZ: 5 }}
                >
                  <div className="flex items-center gap-2">
                    <motion.div 
                      className="w-2 h-2 rounded-full bg-success"
                      animate={{ scale: [1, 1.3, 1] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    />
                    <span className="text-xs font-medium text-foreground">All Saved ✓</span>
                  </div>
                </motion.div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: -20, x: -20, rotateZ: 10 }}
                animate={{ opacity: 1, y: 0, x: 0, rotateZ: 0 }}
                transition={{ delay: 1.5, type: "spring" }}
                className="absolute -bottom-6 -left-6"
                style={{ transformStyle: "preserve-3d" }}
              >
                <motion.div
                  animate={{ 
                    y: [0, 8, 0],
                    rotateZ: [0, -5, 0],
                  }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
                  className="p-3 rounded-xl bg-card/95 border border-primary/30 shadow-2xl backdrop-blur-md"
                  whileHover={{ scale: 1.1, rotateZ: -5 }}
                >
                  <div className="flex items-center gap-2">
                    <motion.div
                      animate={{ rotate: [0, 360] }}
                      transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                    >
                      <Lock className="h-3.5 w-3.5 text-primary" />
                    </motion.div>
                    <span className="text-xs font-medium text-foreground">Blockchain Verified</span>
                  </div>
                </motion.div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 20, scale: 0.8 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                transition={{ delay: 1.7, type: "spring" }}
                className="absolute top-1/2 -right-16 -translate-y-1/2"
              >
                <motion.div
                  animate={{ 
                    y: [0, -6, 0],
                    scale: [1, 1.05, 1],
                  }}
                  transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
                  className="p-2.5 rounded-lg bg-gradient-to-br from-success/20 to-success/10 border border-success/30 shadow-xl backdrop-blur-sm"
                  whileHover={{ scale: 1.15 }}
                >
                  <div className="flex items-center gap-1.5">
                    <motion.div
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                    >
                      <Wifi className="h-3 w-3 text-success" />
                    </motion.div>
                    <span className="text-[10px] font-medium text-success">Online</span>
                  </div>
                </motion.div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Scroll indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
        className="absolute bottom-8 left-1/2 -translate-x-1/2"
      >
        <motion.div
          animate={{ y: [0, 10, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          className="w-6 h-10 rounded-full border-2 border-muted-foreground/30 flex items-start justify-center p-2"
        >
          <motion.div
            animate={{ y: [0, 8, 0], opacity: [1, 0.5, 1] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            className="w-1 h-2 rounded-full bg-muted-foreground/50"
          />
        </motion.div>
      </motion.div>
    </section>
  );
};
