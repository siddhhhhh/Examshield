import { LandingNav } from "@/components/landing/LandingNav";
import { HeroSection } from "@/components/landing/HeroSection";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { TestimonialsSection } from "@/components/landing/TestimonialsSection";
import { StatsSection } from "@/components/landing/StatsSection";
import { CTASection, Footer } from "@/components/landing/CTASection";
import { useSmoothScroll } from "@/hooks/useSmoothScroll";

const Index = () => {
  // Initialize Lenis smooth scrolling + GSAP ScrollTrigger bridge
  useSmoothScroll();

  return (
    <div className="min-h-screen relative overflow-hidden bg-background">
      <LandingNav />
      <HeroSection />
      <FeaturesSection />
      <TestimonialsSection />
      <StatsSection />
      <CTASection />
      <Footer />
    </div>
  );
};

export default Index;
