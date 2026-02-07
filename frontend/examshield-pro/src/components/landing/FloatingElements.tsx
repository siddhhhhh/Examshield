import { motion } from "framer-motion";
import { Shield, Lock, Wifi, CheckCircle, Zap, Globe } from "lucide-react";

const icons = [
  { Icon: Shield, color: "text-primary" },
  { Icon: Lock, color: "text-accent" },
  { Icon: Wifi, color: "text-success" },
  { Icon: CheckCircle, color: "text-primary" },
  { Icon: Zap, color: "text-accent" },
  { Icon: Globe, color: "text-secondary" },
];

export const FloatingElements = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none">
    {icons.map((item, i) => (
      <motion.div
        key={i}
        initial={{ opacity: 0, y: 100 }}
        animate={{
          opacity: [0, 0.6, 0.6, 0],
          y: [-20, -200, -400, -600],
          x: Math.sin(i) * 50,
        }}
        transition={{
          duration: 8 + i * 2,
          delay: i * 1.5,
          repeat: Infinity,
          ease: "linear",
        }}
        className="absolute"
        style={{
          left: `${10 + i * 15}%`,
          bottom: "-50px",
        }}
      >
        <div className="p-3 rounded-xl bg-card/80 backdrop-blur-sm border border-border/50 shadow-lg">
          <item.Icon className={`h-5 w-5 ${item.color}`} />
        </div>
      </motion.div>
    ))}
  </div>
);
