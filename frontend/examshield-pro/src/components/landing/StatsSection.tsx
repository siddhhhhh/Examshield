import { useRef, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BarChart3, Globe, Zap, Shield, TrendingUp, Users } from "lucide-react";
import { AnimatedCounter } from "@/components/shared/AnimatedCounter";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const stats = [
  { label: "Exams Conducted", value: 127, suffix: "K+", icon: BarChart3, color: "primary" },
  { label: "Students Served", value: 500, suffix: "K+", icon: Users, color: "accent" },
  { label: "Platform Uptime", value: 99.9, suffix: "%", icon: Zap, decimals: 1, color: "success" },
  { label: "Zero Data Loss", value: 100, suffix: "%", icon: Shield, color: "primary" },
];

const achievements = [
  { icon: Globe, label: "Countries", value: "45+" },
  { icon: TrendingUp, label: "Growth YoY", value: "180%" },
];

export const StatsSection = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!sectionRef.current) return;

    const ctx = gsap.context(() => {
      const items = sectionRef.current!.querySelectorAll(".stat-card");

      items.forEach((item, i) => {
        gsap.fromTo(
          item,
          { opacity: 0, y: 40, scale: 0.95 },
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
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section id="stats" ref={sectionRef} className="px-6 py-32 max-w-7xl mx-auto relative">
      {/* Enhanced animated background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div 
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[150px]"
          animate={{ 
            scale: [1, 1.3, 1],
            rotate: [0, 180, 360],
          }}
          transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
        />
      </div>

      <div className="relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-16"
        >
          <span className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wide bg-accent/10 text-accent border border-accent/20 mb-6">
            By the Numbers
          </span>
          <h2 className="text-4xl md:text-5xl font-bold text-foreground">
            Proven at{" "}
            <span className="text-gradient">Scale</span>
          </h2>
        </motion.div>

        {/* Main Stats Grid with 3D cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {stats.map((stat, i) => (
            <motion.div
              key={i}
              whileHover={{ 
                y: -12, 
                scale: 1.05,
                rotateY: 5,
                transition: { duration: 0.3 }
              }}
              className="stat-card group"
              style={{ opacity: 0, transformStyle: "preserve-3d", perspective: 1000 }}
            >
              <div className="h-full p-6 md:p-8 rounded-2xl border border-border/50 bg-card/40 backdrop-blur-xl text-center relative overflow-hidden shadow-lg group-hover:shadow-2xl transition-all duration-500">
                {/* Animated gradient hover effect */}
                <motion.div 
                  className="absolute inset-0 bg-gradient-to-br from-primary/10 via-accent/10 to-primary/10 opacity-0 transition-opacity duration-500"
                  whileHover={{ opacity: 1 }}
                >
                  <motion.div
                    animate={{ 
                      backgroundPosition: ["0% 0%", "100% 100%", "0% 0%"],
                    }}
                    transition={{ duration: 5, repeat: Infinity, ease: "linear" }}
                    style={{ 
                      backgroundSize: "200% 200%",
                      background: "linear-gradient(45deg, transparent, rgba(162, 94, 24, 0.1), transparent)"
                    }}
                    className="absolute inset-0"
                  />
                </motion.div>

                {/* Icon with hover animation */}
                <div className="relative z-10 mb-4">
                  <motion.div
                    whileHover={{ 
                      scale: 1.2, 
                      rotate: [0, 360],
                      transition: { rotate: { duration: 0.6 } }
                    }}
                  >
                    <motion.div
                      animate={{ 
                        scale: [1, 1.1, 1],
                      }}
                      transition={{ duration: 2, repeat: Infinity }}
                    >
                      <stat.icon className={`h-6 w-6 text-${stat.color}`} />
                    </motion.div>
                  </motion.div>
                </div>

                {/* Value Display */}
                <motion.div 
                  className="relative z-10 text-4xl md:text-5xl font-bold text-gradient mb-2"
                  whileHover={{ scale: 1.1 }}
                >
                  {isVisible && <AnimatedCounter to={stat.value} decimals={stat.decimals} />}
                  {stat.suffix}
                </motion.div>
                
                {/* Label */}
                <div className="relative z-10 text-sm text-muted-foreground font-medium">{stat.label}</div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Secondary Stats */}
        <div className="flex flex-wrap justify-center gap-8">
          {achievements.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: i === 0 ? -20 : 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 + i * 0.1 }}
              className="flex items-center gap-3 px-6 py-3 rounded-full border border-border bg-card/50 backdrop-blur-sm"
            >
              <item.icon className="h-5 w-5 text-primary" />
              <span className="text-sm text-muted-foreground">{item.label}</span>
              <span className="font-bold text-foreground">{item.value}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
