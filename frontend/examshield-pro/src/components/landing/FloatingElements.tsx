import { motion } from "framer-motion";
import { Shield, Lock, Wifi, CheckCircle, Zap, Globe } from "lucide-react";

const icons = [
  { Icon: Shield, color: "text-primary", gradient: "from-primary/20 to-primary/5" },
  { Icon: Lock, color: "text-accent", gradient: "from-accent/20 to-accent/5" },
  { Icon: Wifi, color: "text-success", gradient: "from-success/20 to-success/5" },
  { Icon: CheckCircle, color: "text-primary", gradient: "from-primary/20 to-primary/5" },
  { Icon: Zap, color: "text-accent", gradient: "from-accent/20 to-accent/5" },
  { Icon: Globe, color: "text-secondary", gradient: "from-secondary/20 to-secondary/5" },
];

export const FloatingElements = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none">
    {icons.map((item, i) => (
      <motion.div
        key={i}
        initial={{ opacity: 0, y: 100, rotateZ: 0, scale: 0.8 }}
        animate={{
          opacity: [0, 0.7, 0.7, 0],
          y: [-20, -200, -400, -600],
          x: [0, Math.sin(i) * 60, Math.sin(i * 2) * 40, 0],
          rotateZ: [0, 180, 360, 540],
          scale: [0.8, 1, 0.9, 0.7],
        }}
        transition={{
          duration: 10 + i * 2,
          delay: i * 1.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute"
        style={{
          left: `${10 + i * 15}%`,
          bottom: "-50px",
          perspective: "1000px",
        }}
      >
        <motion.div
          animate={{
            rotateY: [0, 360],
          }}
          transition={{
            duration: 4,
            repeat: Infinity,
            ease: "linear",
          }}
          className={`p-3 rounded-xl bg-gradient-to-br ${item.gradient} backdrop-blur-sm border border-border/50 shadow-xl`}
          style={{ transformStyle: "preserve-3d" }}
        >
          <item.Icon className={`h-5 w-5 ${item.color}`} />
        </motion.div>
      </motion.div>
    ))}
  </div>
);
