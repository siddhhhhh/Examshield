import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Star, Quote, ChevronLeft, ChevronRight } from "lucide-react";
import { testimonials } from "@/data/mockData";
import { Button } from "@/components/ui/button";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export const TestimonialsSection = () => {
  const [index, setIndex] = useState(0);
  const sectionRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setIndex((i) => (i + 1) % testimonials.length);
    }, 6000);
    return () => clearInterval(interval);
  }, []);

  // Scroll-driven section reveal
  useEffect(() => {
    if (!sectionRef.current || !contentRef.current) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        contentRef.current,
        { scale: 0.95, opacity: 0, y: 40 },
        {
          scale: 1,
          opacity: 1,
          y: 0,
          ease: "power2.out",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 80%",
            end: "top 40%",
            scrub: 1.2,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const next = () => setIndex((i) => (i + 1) % testimonials.length);
  const prev = () => setIndex((i) => (i - 1 + testimonials.length) % testimonials.length);

  return (
    <section id="testimonials" ref={sectionRef} className="relative py-32 overflow-hidden">
      {/* Enhanced gradient background with animation */}
      <motion.div 
        className="absolute inset-0 bg-gradient-to-b from-secondary/5 via-secondary/10 to-secondary/5"
        animate={{ 
          backgroundPosition: ["0% 0%", "100% 100%", "0% 0%"],
        }}
        transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
        style={{ backgroundSize: "200% 200%" }}
      />
      
      {/* Decorative elements with glow */}
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-border to-transparent" />
      <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-border to-transparent" />
      
      {/* Floating orbs for depth */}
      <motion.div 
        className="absolute top-20 left-20 w-64 h-64 bg-primary/5 rounded-full blur-[100px]"
        animate={{ 
          x: [0, 100, 0],
          y: [0, 50, 0],
          scale: [1, 1.2, 1],
        }}
        transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div 
        className="absolute bottom-20 right-20 w-64 h-64 bg-accent/5 rounded-full blur-[100px]"
        animate={{ 
          x: [0, -100, 0],
          y: [0, -50, 0],
          scale: [1, 1.3, 1],
        }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut", delay: 2 }}
      />
      
      <div
        ref={contentRef}
        className="relative z-10 px-6 max-w-5xl mx-auto"
        style={{ opacity: 0 }}
      >
        {/* Header */}
        <div className="text-center mb-12">
          <motion.span
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wide bg-primary/10 text-primary border border-primary/20 mb-6"
          >
            Testimonials
          </motion.span>
          <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-4">
            Trusted by{" "}
            <span className="text-gradient">Leading Institutions</span>
          </h2>
        </div>

        {/* Enhanced Testimonial Card with 3D depth */}
        <div className="relative" style={{ perspective: "2000px" }}>
          <motion.div 
            className="relative bg-card/60 backdrop-blur-2xl rounded-3xl border border-border/50 p-10 md:p-14 shadow-2xl overflow-hidden"
            whileHover={{ 
              scale: 1.02,
              rotateX: 2,
              transition: { duration: 0.3 }
            }}
            style={{ transformStyle: "preserve-3d" }}
          >
            {/* Animated mesh gradient background */}
            <motion.div
              className="absolute inset-0 opacity-30"
              animate={{ 
                backgroundPosition: ["0% 0%", "100% 100%", "0% 0%"],
              }}
              transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
              style={{ 
                background: "linear-gradient(45deg, hsl(var(--primary) / 0.1), hsl(var(--accent) / 0.1), hsl(var(--primary) / 0.1))",
                backgroundSize: "200% 200%"
              }}
            />

            {/* Enhanced quote icon */}
            <motion.div 
              className="absolute -top-6 left-10"
              whileHover={{ 
                scale: 1.1, 
                rotate: [0, -10, 10, 0],
                transition: { duration: 0.5 }
              }}
            >
              <div className="w-12 h-12 rounded-2xl gradient-primary flex items-center justify-center shadow-xl shadow-primary/30 relative overflow-hidden">
                <motion.div
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                  animate={{ x: ["-100%", "100%"] }}
                  transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
                />
                <Quote className="h-6 w-6 text-primary-foreground relative z-10" />
              </div>
            </motion.div>

            <div className="pt-4 relative z-10" style={{ transform: "translateZ(20px)" }}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 30, rotateX: -15, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -30, rotateX: 15, scale: 0.95 }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                >
                  {/* Animated Stars */}
                  <div className="flex items-center gap-1 mb-6">
                    {[...Array(5)].map((_, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, scale: 0, rotate: -180 }}
                        animate={{ opacity: 1, scale: 1, rotate: 0 }}
                        transition={{ delay: i * 0.1, type: "spring", stiffness: 200 }}
                        whileHover={{ 
                          scale: 1.3, 
                          rotate: 360,
                          transition: { duration: 0.3 }
                        }}
                      >
                        <Star className="h-5 w-5 text-accent fill-accent" />
                      </motion.div>
                    ))}
                  </div>

                  {/* Quote with letter spacing animation */}
                  <blockquote className="text-2xl md:text-3xl font-medium text-foreground mb-8 leading-relaxed">
                    &ldquo;{testimonials[index].quote}&rdquo;
                  </blockquote>

                  {/* Author with enhanced styling */}
                  <motion.div 
                    className="flex items-center gap-4"
                    whileHover={{ x: 5 }}
                  >
                    <motion.div
                      whileHover={{ scale: 1.1, rotate: 5 }}
                      className="relative"
                    >
                      <motion.div
                        className="absolute inset-0 rounded-full bg-gradient-to-br from-primary/30 to-accent/30 blur-md"
                        animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0.8, 0.5] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      />
                      <img
                        src={testimonials[index].avatar}
                        alt={testimonials[index].author}
                        className="w-14 h-14 rounded-full object-cover ring-4 ring-primary/20 relative z-10"
                      />
                    </motion.div>
                    <div>
                      <p className="font-bold text-foreground text-lg">
                        {testimonials[index].author}
                      </p>
                      <p className="text-muted-foreground">
                        {testimonials[index].role}
                      </p>
                    </div>
                  </motion.div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Enhanced Navigation */}
            <div className="absolute bottom-10 right-10 flex items-center gap-2">
              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={prev}
                  className="rounded-full w-10 h-10 bg-card/50 backdrop-blur-sm border-border/50 hover:bg-card hover:border-primary/30 transition-all"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
              </motion.div>
              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={next}
                  className="rounded-full w-10 h-10 bg-card/50 backdrop-blur-sm border-border/50 hover:bg-card hover:border-primary/30 transition-all"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </motion.div>
            </div>
          </motion.div>
        </div>

        {/* Enhanced Dots with animations */}
        <div className="flex gap-2 justify-center mt-8">
          {testimonials.map((_, i) => (
            <motion.button
              key={i}
              onClick={() => setIndex(i)}
              whileHover={{ scale: 1.3 }}
              whileTap={{ scale: 0.9 }}
              className={`h-2.5 rounded-full transition-all duration-300 ${
                i === index
                  ? "bg-gradient-primary w-10 shadow-lg shadow-primary/30"
                  : "bg-muted w-2.5 hover:bg-muted-foreground/30 hover:w-6"
              }`}
              aria-label={`Testimonial ${i + 1}`}
            >
              {i === index && (
                <motion.div
                  layoutId="testimonial-indicator"
                  className="h-full w-full rounded-full bg-gradient-primary"
                />
              )}
            </motion.button>
          ))}
        </div>
      </div>
    </section>
  );
};
