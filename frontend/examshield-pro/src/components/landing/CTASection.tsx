import { useRef, useEffect } from "react";
import { ChevronRight, Shield, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { WordReveal } from "./WordReveal";
import { ParallaxLayer } from "./ParallaxLayer";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export const CTASection = () => {
  const navigate = useNavigate();
  const sectionRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sectionRef.current || !cardRef.current) return;

    const ctx = gsap.context(() => {
      // Card scales up and rotates into view
      gsap.fromTo(
        cardRef.current,
        {
          scale: 0.85,
          rotateX: 10,
          opacity: 0,
        },
        {
          scale: 1,
          rotateX: 0,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 80%",
            end: "top 40%",
            scrub: 1.2,
          },
        }
      );

      // Button entrance
      if (btnRef.current) {
        gsap.fromTo(
          btnRef.current,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.5,
            ease: "power2.out",
            scrollTrigger: {
              trigger: btnRef.current,
              start: "top 90%",
              toggleActions: "play none none none",
            },
          }
        );
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="px-6 py-28 max-w-7xl mx-auto" style={{ perspective: "1000px" }}>
      <div
        ref={cardRef}
        className="gradient-primary rounded-3xl p-10 md:p-16 text-center relative overflow-hidden"
        style={{ opacity: 0 }}
      >
        {/* Parallax decorative shapes */}
        <ParallaxLayer speed={0.1} className="absolute -top-16 -right-16" rotate={15}>
          <div className="w-48 h-48 bg-primary-foreground/10 rounded-full" />
        </ParallaxLayer>
        <ParallaxLayer speed={-0.08} className="absolute -bottom-10 -left-10">
          <div className="w-32 h-32 bg-primary-foreground/5 rounded-full" />
        </ParallaxLayer>
        <div className="absolute top-1/2 right-20 w-20 h-20 bg-primary-foreground/5 rounded-xl rotate-12" />

        <div className="relative z-10">
          <WordReveal
            text="Ready to Transform Your Exams?"
            as="h2"
            className="text-3xl md:text-4xl font-bold text-primary-foreground mb-4"
            scrub
            start="top 75%"
            end="top 50%"
          />
          <WordReveal
            text="Join thousands of institutions delivering resilient, fair examinations worldwide."
            as="p"
            className="text-primary-foreground/80 text-lg mb-8 max-w-xl mx-auto"
            scrub
            start="top 72%"
            end="top 48%"
          />
          <div ref={btnRef} style={{ opacity: 0 }}>
            <Button
              size="lg"
              className="bg-primary-foreground text-primary hover:bg-primary-foreground/90 border-0 px-8 text-base h-12 shadow-lg"
              onClick={() => navigate("/login")}
            >
              Get Started Today
              <ChevronRight className="ml-1 h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
};

export const Footer = () => (
  <footer className="px-6 py-10 border-t border-border">
    <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg gradient-primary flex items-center justify-center">
          <Shield className="h-4 w-4 text-primary-foreground" />
        </div>
        <span className="font-semibold text-foreground">ExamShield</span>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Lock className="h-3 w-3" />
        <span>Latest submission anchored: 2 min ago</span>
      </div>
      <p className="text-sm text-muted-foreground">
        © 2024 ExamShield. All rights reserved.
      </p>
    </div>
  </footer>
);
