import { motion } from "framer-motion";
import { useNavigate, useLocation } from "react-router-dom";
import { Shield, ArrowLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fadeInUp, staggerContainer, zoomIn } from "@/lib/animations";
import { useEffect } from "react";

const NotFound = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="text-center max-w-md"
      >
        <motion.div variants={zoomIn} className="mb-6">
          <div className="relative inline-block">
            <div className="w-24 h-24 rounded-2xl bg-muted flex items-center justify-center mx-auto">
              <Search className="h-12 w-12 text-muted-foreground" />
            </div>
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -top-2 -right-2 w-8 h-8 rounded-lg gradient-primary flex items-center justify-center"
            >
              <Shield className="h-4 w-4 text-primary-foreground" />
            </motion.div>
          </div>
        </motion.div>

        <motion.h1 variants={fadeInUp} className="text-6xl font-bold text-foreground mb-3">
          404
        </motion.h1>
        <motion.h2 variants={fadeInUp} className="text-xl font-semibold text-foreground mb-2">
          This page took a wrong turn
        </motion.h2>
        <motion.p variants={fadeInUp} className="text-muted-foreground mb-8">
          Looks like this page got lost during an exam crash. Don&apos;t worry,
          your answers are still safe!
        </motion.p>

        <motion.div variants={fadeInUp}>
          <Button
            onClick={() => navigate("/")}
            className="gradient-primary text-primary-foreground border-0 shadow-lg shadow-primary/20"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Safety
          </Button>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default NotFound;
