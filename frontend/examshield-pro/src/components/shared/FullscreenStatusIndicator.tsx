/**
 * FullscreenStatusIndicator Component
 * 
 * Displays current fullscreen status in the exam interface.
 * Shows green checkmark when active, warning when not.
 */

import { motion } from 'framer-motion';
import { Maximize2, ShieldCheck, ShieldAlert } from 'lucide-react';

interface FullscreenStatusIndicatorProps {
  isActive: boolean;
  exitAttempts: number;
  className?: string;
}

export const FullscreenStatusIndicator = ({
  isActive,
  exitAttempts,
  className = '',
}: FullscreenStatusIndicatorProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex items-center gap-2 ${className}`}
    >
      {isActive ? (
        <>
          {/* Active fullscreen indicator */}
          <div className="flex items-center gap-2 px-3 py-1.5 bg-green-100 dark:bg-green-900/30 border border-green-300 dark:border-green-700 rounded-lg">
            <motion.div
              animate={{ 
                scale: [1, 1.2, 1],
              }}
              transition={{ 
                duration: 2,
                repeat: Infinity,
                ease: 'easeInOut'
              }}
            >
              <ShieldCheck className="w-4 h-4 text-green-600 dark:text-green-400" />
            </motion.div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-green-700 dark:text-green-300">
                Fullscreen Active
              </span>
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            </div>
          </div>
          
          {/* Show exit attempts if any */}
          {exitAttempts > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="px-2 py-1 bg-amber-100 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 rounded text-xs font-semibold text-amber-700 dark:text-amber-300"
            >
              {exitAttempts} warning{exitAttempts > 1 ? 's' : ''}
            </motion.div>
          )}
        </>
      ) : (
        <>
          {/* Inactive fullscreen warning */}
          <motion.div
            animate={{ 
              backgroundColor: ['#fee2e2', '#fecaca', '#fee2e2'],
            }}
            transition={{ 
              duration: 1.5,
              repeat: Infinity,
              ease: 'easeInOut'
            }}
            className="flex items-center gap-2 px-3 py-1.5 border border-red-300 dark:border-red-700 rounded-lg"
          >
            <motion.div
              animate={{ 
                rotate: [0, -10, 10, -10, 0],
              }}
              transition={{ 
                duration: 0.5,
                repeat: Infinity,
                repeatDelay: 1
              }}
            >
              <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400" />
            </motion.div>
            <span className="text-xs font-semibold text-red-700 dark:text-red-300">
              Not in Fullscreen
            </span>
          </motion.div>
        </>
      )}
    </motion.div>
  );
};
