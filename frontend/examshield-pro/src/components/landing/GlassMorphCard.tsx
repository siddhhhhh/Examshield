import { motion } from "framer-motion";
import { ReactNode } from "react";

interface GlassMorphCardProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  hover?: boolean;
}

export const GlassMorphCard = ({
  children,
  className = "",
  delay = 0,
  hover = true,
}: GlassMorphCardProps) => (
  <motion.div
    initial={{ opacity: 0, y: 30, rotateX: 10 }}
    animate={{ opacity: 1, y: 0, rotateX: 0 }}
    transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}
    whileHover={hover ? { y: -8, scale: 1.02 } : undefined}
    className={`relative overflow-hidden rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-2xl ${className}`}
    style={{ perspective: "1000px" }}
  >
    {/* Glassmorphism gradient overlay */}
    <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-accent/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
    
    {/* Shine effect */}
    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700">
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-primary-foreground/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
    </div>

    <div className="relative z-10">{children}</div>
  </motion.div>
);
