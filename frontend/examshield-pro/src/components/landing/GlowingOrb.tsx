import { motion } from "framer-motion";

interface GlowingOrbProps {
  className?: string;
  color?: "primary" | "accent" | "secondary";
  size?: "sm" | "md" | "lg" | "xl";
  delay?: number;
}

const colorMap = {
  primary: "from-primary/30 to-primary/5",
  accent: "from-accent/30 to-accent/5",
  secondary: "from-secondary/30 to-secondary/5",
};

const sizeMap = {
  sm: "w-32 h-32",
  md: "w-64 h-64",
  lg: "w-96 h-96",
  xl: "w-[500px] h-[500px]",
};

export const GlowingOrb = ({
  className = "",
  color = "primary",
  size = "md",
  delay = 0,
}: GlowingOrbProps) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.8 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={{ duration: 1.5, delay, ease: "easeOut" }}
    className={`absolute rounded-full bg-gradient-radial ${colorMap[color]} ${sizeMap[size]} blur-3xl ${className}`}
  />
);
