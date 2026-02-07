/**
 * FullscreenExitWarningModal Component
 * 
 * Warning modal shown on first fullscreen exit attempt.
 * Gives student one chance to return to fullscreen before auto-submit.
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Maximize2, Clock } from 'lucide-react';
import { requestFullscreen } from '@/utils/fullscreenUtils';

interface FullscreenExitWarningModalProps {
  isOpen: boolean;
  onReturnToFullscreen: () => void;
  onCountdownComplete?: () => void;
  countdownDuration?: number; // in seconds
}

export const FullscreenExitWarningModal = ({
  isOpen,
  onReturnToFullscreen,
  onCountdownComplete,
  countdownDuration = 10,
}: FullscreenExitWarningModalProps) => {
  const [countdown, setCountdown] = useState(countdownDuration);
  const [isReturning, setIsReturning] = useState(false);

  /**
   * Countdown timer
   */
  useEffect(() => {
    if (!isOpen) {
      setCountdown(countdownDuration);
      return;
    }

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          // Auto-return to fullscreen when countdown reaches 0
          if (onCountdownComplete) {
            onCountdownComplete();
          }
          handleReturnToFullscreen();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, countdownDuration, onCountdownComplete]);

  /**
   * Calculate progress percentage for circular progress
   */
  const progressPercentage = (countdown / countdownDuration) * 100;
  const circumference = 2 * Math.PI * 45; // radius = 45
  const strokeDashoffset = circumference - (progressPercentage / 100) * circumference;

  /**
   * Handle returning to fullscreen
   */
  const handleReturnToFullscreen = async () => {
    setIsReturning(true);

    try {
      await requestFullscreen();
      
      // Wait a moment to ensure fullscreen is active
      setTimeout(() => {
        onReturnToFullscreen();
        setIsReturning(false);
        setCountdown(countdownDuration);
      }, 300);
    } catch (err) {
      console.error('Failed to re-enter fullscreen:', err);
      // If user denies, this will be treated as a second violation
      // and will trigger auto-submit through the parent component
      setIsReturning(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop - with red tint for urgency */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-red-900/40 backdrop-blur-md z-[100]"
          />

          {/* Modal */}
          <div className="fixed inset-0 flex items-center justify-center z-[100] p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ 
                opacity: 1, 
                scale: 1, 
                y: 0,
              }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: 'spring', duration: 0.5 }}
              className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border-4 border-red-500"
            >
              {/* Header with warning animation */}
              <motion.div
                animate={{ 
                  backgroundColor: ['#dc2626', '#b91c1c', '#dc2626'],
                }}
                transition={{ 
                  duration: 2,
                  repeat: Infinity,
                  ease: 'easeInOut'
                }}
                className="p-6 text-white"
              >
                <motion.div 
                  initial={{ rotate: -10 }}
                  animate={{ rotate: [0, -10, 10, -10, 0] }}
                  transition={{ 
                    duration: 0.5,
                    repeat: Infinity,
                    repeatDelay: 2
                  }}
                  className="flex items-center gap-3 mb-2"
                >
                  <div className="p-3 bg-white/20 rounded-xl">
                    <AlertTriangle className="w-8 h-8" />
                  </div>
                  <div className="flex-1">
                    <h2 className="text-2xl font-bold">⚠️ Fullscreen Exit Detected</h2>
                    <p className="text-red-100 text-sm">This is your only warning</p>
                  </div>
                </motion.div>
              </motion.div>

              {/* Content */}
              <div className="p-6 space-y-4">
                {/* Countdown display */}
                <div className="flex justify-center py-4">
                  <div className="relative">
                    {/* SVG circular progress */}
                    <svg className="w-32 h-32 transform -rotate-90">
                      {/* Background circle */}
                      <circle
                        cx="64"
                        cy="64"
                        r="45"
                        stroke="currentColor"
                        strokeWidth="8"
                        fill="none"
                        className="text-gray-200 dark:text-gray-700"
                      />
                      {/* Progress circle */}
                      <circle
                        cx="64"
                        cy="64"
                        r="45"
                        stroke="currentColor"
                        strokeWidth="8"
                        fill="none"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        className="text-red-500 transition-all duration-1000 ease-linear"
                        strokeLinecap="round"
                      />
                    </svg>
                    {/* Countdown number */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <Clock className="w-6 h-6 text-red-500 mb-1" />
                      <span className="text-4xl font-bold text-red-600 dark:text-red-400">
                        {countdown}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">seconds</span>
                    </div>
                  </div>
                </div>

                {/* Warning message */}
                <div className="bg-red-50 dark:bg-red-900/20 border-2 border-red-200 dark:border-red-800 rounded-lg p-4 space-y-3">
                  <p className="text-red-800 dark:text-red-200 font-semibold text-center">
                    You have attempted to exit fullscreen mode!
                  </p>
                  
                  <div className="text-sm text-red-700 dark:text-red-300 space-y-2">
                    <p className="text-center">
                      If you exit fullscreen again, your exam will be <strong>automatically submitted and terminated</strong>.
                    </p>
                    
                    <div className="bg-white/50 dark:bg-gray-900/50 rounded p-3 text-center">
                      <p className="font-semibold mb-1">No more warnings will be given</p>
                      <p className="text-xs">Any further fullscreen exit will end your exam immediately</p>
                    </div>
                  </div>
                </div>

                {/* Auto-return notice */}
                <p className="text-sm text-gray-600 dark:text-gray-400 text-center">
                  Returning to fullscreen automatically in <strong>{countdown}</strong> seconds...
                </p>
              </div>

              {/* Actions */}
              <div className="p-6 bg-gray-50 dark:bg-gray-800 flex justify-center">
                <Button
                  onClick={handleReturnToFullscreen}
                  disabled={isReturning}
                  size="lg"
                  className="min-w-[250px] bg-red-600 hover:bg-red-700 text-white font-semibold shadow-lg"
                >
                  {isReturning ? (
                    <>
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                        className="w-5 h-5 border-2 border-white border-t-transparent rounded-full mr-2"
                      />
                      Returning...
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-5 h-5 mr-2" />
                      Return to Fullscreen Now
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
};
