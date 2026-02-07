import { motion } from "framer-motion";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { CheckCircle } from "lucide-react";

export const StatusBar = () => {
  const { isOnline, lastSynced } = useOnlineStatus();
  const secondsAgo = Math.floor((Date.now() - lastSynced.getTime()) / 1000);

  return (
    <div className="flex items-center gap-3 text-sm">
      {/* Network indicator */}
      <div className="flex items-center gap-1.5">
        <motion.div
          animate={isOnline ? { scale: [1, 1.3, 1] } : {}}
          transition={{ repeat: Infinity, duration: 2 }}
          className={`w-2 h-2 rounded-full ${
            isOnline ? "bg-success" : "bg-destructive"
          }`}
        />
        <span className="text-xs text-muted-foreground hidden sm:inline">
          {isOnline ? "Connected" : "Offline"}
        </span>
      </div>

      {/* Sync status */}
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground hidden sm:flex">
        <CheckCircle className="h-3 w-3 text-success" />
        <span>{secondsAgo < 5 ? "Synced just now" : `Synced ${secondsAgo}s ago`}</span>
      </div>
    </div>
  );
};
