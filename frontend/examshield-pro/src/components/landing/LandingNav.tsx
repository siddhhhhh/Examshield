import { motion } from "framer-motion";
import { Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

export const LandingNav = () => {
  const navigate = useNavigate();

  return (
    <nav className="relative z-20 flex items-center justify-between px-6 py-4 max-w-7xl mx-auto">
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center gap-2.5"
      >
        <div className="w-9 h-9 rounded-xl gradient-primary flex items-center justify-center">
          <Shield className="h-5 w-5 text-primary-foreground" />
        </div>
        <span className="text-xl font-bold text-foreground">ExamShield</span>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
        className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground"
      >
        <a href="#features" className="hover:text-foreground transition-colors">Features</a>
        <a href="#testimonials" className="hover:text-foreground transition-colors">Testimonials</a>
        <a href="#stats" className="hover:text-foreground transition-colors">About</a>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center gap-3"
      >
        <Button variant="ghost" onClick={() => navigate("/login")} className="text-foreground">
          Log In
        </Button>
        <Button
          onClick={() => navigate("/register")}
          className="gradient-primary text-primary-foreground border-0 hidden sm:inline-flex"
        >
          Get Started
        </Button>
      </motion.div>
    </nav>
  );
};
