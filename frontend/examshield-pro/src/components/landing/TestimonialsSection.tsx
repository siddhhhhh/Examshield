import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Star } from "lucide-react";
import { testimonials } from "@/data/mockData";
import { WordReveal } from "./WordReveal";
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
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Scroll-driven section reveal
  useEffect(() => {
    if (!sectionRef.current || !contentRef.current) return;

    const ctx = gsap.context(() => {
      // Section scales and fades in as user scrolls to it
      gsap.fromTo(
        contentRef.current,
        {
          scale: 0.92,
          opacity: 0,
          y: 60,
        },
        {
          scale: 1,
          opacity: 1,
          y: 0,
          ease: "power2.out",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 80%",
            end: "top 35%",
            scrub: 1.2,
          },
        }
      );

      // Parallax the background slightly
      gsap.to(sectionRef.current!.querySelector(".testimonial-bg"), {
        y: -40,
        ease: "none",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section id="testimonials" ref={sectionRef} className="relative py-28 overflow-hidden">
      <div className="testimonial-bg absolute inset-0 bg-secondary dark:bg-secondary/40 will-change-transform" />
      
      <div
        ref={contentRef}
        className="relative z-10 px-6 max-w-4xl mx-auto text-center"
        style={{ opacity: 0 }}
      >
        <div className="mb-8">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wide bg-primary-foreground/20 text-primary-foreground mb-4">
            Testimonials
          </span>
          <WordReveal
            text="Trusted by Leading Institutions"
            as="h2"
            className="text-3xl md:text-4xl font-bold text-secondary-foreground"
            scrub
            start="top 75%"
            end="top 50%"
          />
        </div>

        <div className="relative h-48 mt-12" style={{ perspective: "800px" }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={index}
              initial={{ opacity: 0, rotateY: -30, z: -50 }}
              animate={{ opacity: 1, rotateY: 0, z: 0 }}
              exit={{ opacity: 0, rotateY: 30, z: -50 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 flex flex-col items-center justify-center"
            >
              <div className="flex items-center gap-1 mb-4">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="h-5 w-5 text-accent fill-accent" />
                ))}
              </div>
              <blockquote className="text-xl md:text-2xl font-medium text-secondary-foreground/90 mb-6 leading-relaxed max-w-2xl">
                &ldquo;{testimonials[index].quote}&rdquo;
              </blockquote>
              <div className="flex items-center gap-3">
                <img
                  src={testimonials[index].avatar}
                  alt={testimonials[index].author}
                  className="w-10 h-10 rounded-full object-cover"
                />
                <div className="text-left">
                  <p className="text-secondary-foreground font-semibold text-sm">
                    {testimonials[index].author}
                  </p>
                  <p className="text-secondary-foreground/60 text-xs">
                    {testimonials[index].role}
                  </p>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex gap-2 justify-center mt-6">
          {testimonials.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === index
                  ? "bg-primary-foreground w-8"
                  : "bg-primary-foreground/30 w-2 hover:bg-primary-foreground/50"
              }`}
              aria-label={`Testimonial ${i + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
