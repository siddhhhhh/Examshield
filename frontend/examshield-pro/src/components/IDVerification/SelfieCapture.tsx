/**
 * Selfie Capture Component
 * Captures a live selfie for face verification against ID card photo
 */

import React, { useRef, useState, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import { Camera, RefreshCw, AlertCircle, Loader2, CheckCircle2, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';

interface SelfieCaptureProps {
  onCapture: (selfieBase64: string) => void;
  onError?: (error: string) => void;
  onSkip?: () => void;
}

export const SelfieCapture: React.FC<SelfieCaptureProps> = ({ 
  onCapture, 
  onError,
  onSkip 
}) => {
  const webcamRef = useRef<Webcam>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const handleUserMedia = useCallback(() => {
    setCameraError(null);
  }, []);

  const handleUserMediaError = useCallback((error: string | DOMException) => {
    console.error('Camera error:', error);
    let errorMessage = 'Unable to access camera. Please check permissions.';
    
    if (typeof error === 'object' && 'name' in error) {
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        errorMessage = 'Camera permission denied. Please enable camera access.';
      } else if (error.name === 'NotFoundError') {
        errorMessage = 'No camera found.';
      }
    }
    
    setCameraError(errorMessage);
    onError?.(errorMessage);
  }, [onError]);

  const startCountdown = useCallback(() => {
    setCountdown(3);
  }, []);

  // Countdown timer
  useEffect(() => {
    if (countdown === null || countdown === 0) return;

    const timer = setTimeout(() => {
      if (countdown === 1) {
        // Take photo
        capturePhoto();
      } else {
        setCountdown(countdown - 1);
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown]);

  const capturePhoto = useCallback(() => {
    if (!webcamRef.current) {
      onError?.('Camera not ready');
      return;
    }

    try {
      const imageSrc = webcamRef.current.getScreenshot();
      
      if (!imageSrc) {
        onError?.('Failed to capture selfie');
        return;
      }

      setCapturedImage(imageSrc);
      setIsCapturing(true);
      setCountdown(null);

      // Small delay for feedback
      setTimeout(() => {
        onCapture(imageSrc);
      }, 500);

    } catch (error) {
      console.error('Capture error:', error);
      onError?.('Failed to capture selfie');
    }
  }, [onCapture, onError]);

  const handleCapture = useCallback(() => {
    startCountdown();
  }, [startCountdown]);

  const retryCapture = useCallback(() => {
    setCapturedImage(null);
    setIsCapturing(false);
    setCountdown(null);
  }, []);

  return (
    <div className="relative w-full max-w-2xl mx-auto">
      {/* Instructions */}
      <Alert className="mb-6 border-blue-500 bg-blue-500/10">
        <User className="h-4 w-4 text-blue-500" />
        <AlertDescription>
          <span className="font-semibold text-blue-600 dark:text-blue-400">
            Face Verification Required
          </span>
          <br />
          <span className="text-sm">
            Take a selfie so we can verify you match the photo on your ID card. Look directly at the camera.
          </span>
        </AlertDescription>
      </Alert>

      {/* Camera Error */}
      {cameraError && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{cameraError}</AlertDescription>
        </Alert>
      )}

      {/* Camera View */}
      <div className="relative bg-black rounded-lg overflow-hidden shadow-2xl">
        {!capturedImage && !cameraError && (
          <>
            <Webcam
              ref={webcamRef}
              audio={false}
              screenshotFormat="image/jpeg"
              screenshotQuality={0.95}
              videoConstraints={{
                width: 1280,
                height: 720,
                facingMode: 'user',
              }}
              onUserMedia={handleUserMedia}
              onUserMediaError={handleUserMediaError}
              className="w-full h-auto"
              mirrored
            />

            {/* Face oval guide */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="relative">
                <div className="w-64 h-80 border-4 border-dashed border-white/60 rounded-full shadow-lg"></div>
                {countdown === null && (
                  <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 whitespace-nowrap">
                    <p className="text-white text-lg font-semibold text-center drop-shadow-lg">
                      Position your face in the oval
                    </p>
                    <p className="text-white/80 text-sm text-center mt-1 drop-shadow-md">
                      Look directly at the camera
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Countdown overlay */}
            {countdown !== null && countdown > 0 && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                <div className="text-white text-9xl font-bold animate-pulse">
                  {countdown}
                </div>
              </div>
            )}
          </>
        )}

        {/* Captured Image */}
        {capturedImage && (
          <div className="relative">
            <img src={capturedImage} alt="Captured Selfie" className="w-full h-auto" />
            {isCapturing && (
              <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                <div className="text-center text-white">
                  <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
                  <p className="text-xl font-semibold">Selfie Captured!</p>
                  <p className="text-sm text-white/80 mt-2">Verifying face match...</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* No Camera */}
        {cameraError && (
          <div className="w-full aspect-video bg-gray-900 flex items-center justify-center">
            <div className="text-center text-gray-400">
              <Camera className="h-16 w-16 mx-auto mb-4 opacity-50" />
              <p>Camera not available</p>
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="mt-6 flex justify-center gap-4">
        {!isCapturing && !capturedImage && !cameraError && countdown === null && (
          <>
            <Button
              size="lg"
              onClick={handleCapture}
              className="min-w-[180px]"
            >
              <Camera className="mr-2 h-5 w-5" />
              Take Selfie
            </Button>
            {onSkip && (
              <Button
                size="lg"
                variant="outline"
                onClick={onSkip}
                className="min-w-[180px]"
              >
                Skip (Not Recommended)
              </Button>
            )}
          </>
        )}

        {capturedImage && !isCapturing && (
          <Button
            size="lg"
            variant="outline"
            onClick={retryCapture}
            className="min-w-[180px]"
          >
            <RefreshCw className="mr-2 h-5 w-5" />
            Retake Selfie
          </Button>
        )}
      </div>

      {/* Help Text */}
      {!isCapturing && !capturedImage && !cameraError && countdown === null && (
        <div className="mt-4 text-center">
          <p className="text-sm text-muted-foreground">
            📸 A countdown will start before the photo is taken
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Ensure good lighting and look directly at the camera
          </p>
        </div>
      )}
    </div>
  );
};
