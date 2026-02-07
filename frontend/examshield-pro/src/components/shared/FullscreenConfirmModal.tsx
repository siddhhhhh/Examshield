/**
 * FullscreenConfirmModal Component
 * 
 * Pre-exam modal that requires student confirmation before entering fullscreen mode.
 * Explains the consequences of exiting fullscreen during the exam.
 */

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Maximize2, AlertTriangle, CheckCircle, X } from 'lucide-react';
import { requestFullscreen, hasFullscreenSupport } from '@/utils/fullscreenUtils';

interface FullscreenConfirmModalProps {
  isOpen: boolean;
  examTitle: string;
  onConfirm: () => void;
  onCancel: () => void;
  onFullscreenEntered: () => void;
  onFullscreenError: (error: string) => void;
}

export const FullscreenConfirmModal = ({
  isOpen,
  examTitle,
  onConfirm,
  onCancel,
  onFullscreenEntered,
  onFullscreenError,
}: FullscreenConfirmModalProps) => {
  const [understood, setUnderstood] = useState(false);
  const [isEntering, setIsEntering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRetry, setShowRetry] = useState(false);

  const supportInfo = hasFullscreenSupport();

  /**
   * Handle entering fullscreen mode
   */
  const handleEnterFullscreen = async () => {
    setIsEntering(true);
    setError(null);

    try {
      // Check browser support
      if (!supportInfo.supported) {
        throw new Error(
          supportInfo.message || 'Fullscreen is not supported on your browser'
        );
      }

      // Request fullscreen
      await requestFullscreen();

      // Wait a moment to ensure fullscreen is active
      setTimeout(() => {
        onConfirm();
        onFullscreenEntered();
        setIsEntering(false);
      }, 300);
    } catch (err: any) {
      console.error('Fullscreen request failed:', err);
      
      let errorMessage = 'Failed to enter fullscreen mode. ';
      
      if (err.message?.includes('not supported')) {
        errorMessage += 'Your browser does not support fullscreen. Please use Chrome, Firefox, or Edge.';
      } else if (err.name === 'NotAllowedError') {
        errorMessage += 'Permission denied. Please allow fullscreen access when prompted.';
      } else {
        errorMessage += 'Please try again or check your browser settings.';
      }

      setError(errorMessage);
      setShowRetry(true);
      setIsEntering(false);
      onFullscreenError(errorMessage);
    }
  };

  /**
   * Handle retry after error
   */
  const handleRetry = () => {
    setError(null);
    setShowRetry(false);
    handleEnterFullscreen();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50"
          />

          {/* Modal */}
          <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: 'spring', duration: 0.5 }}
              className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden"
            >
              {/* Header */}
              <div className="bg-gradient-to-r from-green-500 to-emerald-600 p-6 text-white">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-3 bg-white/20 rounded-xl">
                    <Maximize2 className="w-8 h-8" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold">Fullscreen Mode Required</h2>
                    <p className="text-green-100 text-sm">{examTitle}</p>
                  </div>
                </div>
              </div>

              {/* Content */}
              <div className="p-6 space-y-4">
                {/* Mobile warning */}
                {supportInfo.mobile && (
                  <div className="flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
                    <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-amber-800 dark:text-amber-200">
                      <p className="font-semibold mb-1">Mobile Device Detected</p>
                      <p>{supportInfo.message}</p>
                    </div>
                  </div>
                )}

                {/* Browser not supported error */}
                {!supportInfo.supported && (
                  <div className="flex items-start gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                    <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-red-800 dark:text-red-200">
                      <p className="font-semibold mb-1">Browser Not Supported</p>
                      <p>{supportInfo.message}</p>
                    </div>
                  </div>
                )}

                {/* Main message */}
                <div className="space-y-3">
                  <p className="text-gray-700 dark:text-gray-300">
                    This exam requires <strong>fullscreen mode</strong> to ensure exam integrity. 
                    You will not be able to exit fullscreen during the exam.
                  </p>

                  <div className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 p-4 rounded">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                      <div className="text-sm text-red-800 dark:text-red-200">
                        <p className="font-semibold mb-2">Important Warning:</p>
                        <ul className="space-y-1 list-disc list-inside">
                          <li>First exit attempt: You will receive a warning</li>
                          <li>Second exit attempt: Your exam will be <strong>automatically submitted and terminated</strong></li>
                          <li>This applies to pressing ESC, F11, or using browser controls</li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Your exam will begin immediately after entering fullscreen mode.
                  </p>
                </div>

                {/* Error message */}
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg"
                  >
                    <X className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-red-800 dark:text-red-200">
                      <p className="font-semibold mb-1">Error</p>
                      <p>{error}</p>
                    </div>
                  </motion.div>
                )}

                {/* Confirmation checkbox */}
                <label className="flex items-start gap-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-750 transition-colors">
                  <input
                    type="checkbox"
                    checked={understood}
                    onChange={(e) => setUnderstood(e.target.checked)}
                    className="mt-1 w-5 h-5 rounded border-gray-300 text-green-600 focus:ring-green-500"
                    disabled={!supportInfo.supported}
                  />
                  <span className="text-sm text-gray-700 dark:text-gray-300 font-medium">
                    I understand that exiting fullscreen will result in my exam being terminated
                  </span>
                </label>
              </div>

              {/* Actions */}
              <div className="p-6 bg-gray-50 dark:bg-gray-800 flex gap-3 justify-end">
                <Button
                  variant="outline"
                  onClick={onCancel}
                  disabled={isEntering}
                  className="min-w-[120px]"
                >
                  Cancel
                </Button>

                {showRetry ? (
                  <Button
                    onClick={handleRetry}
                    disabled={isEntering || !supportInfo.supported}
                    className="min-w-[200px] bg-amber-600 hover:bg-amber-700"
                  >
                    <AlertTriangle className="w-4 h-4 mr-2" />
                    Retry Fullscreen
                  </Button>
                ) : (
                  <Button
                    onClick={handleEnterFullscreen}
                    disabled={!understood || isEntering || !supportInfo.supported}
                    className="min-w-[200px] bg-green-600 hover:bg-green-700"
                  >
                    {isEntering ? (
                      <>
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                          className="w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"
                        />
                        Entering...
                      </>
                    ) : (
                      <>
                        <Maximize2 className="w-4 h-4 mr-2" />
                        Enter Fullscreen & Start Exam
                      </>
                    )}
                  </Button>
                )}
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
};
