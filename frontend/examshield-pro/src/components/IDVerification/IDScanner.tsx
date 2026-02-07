/**
 * ID Scanner Component
 * Handles file upload (PDF/JPG/JPEG) or camera capture for ID card verification
 */

import React, { useRef, useState, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import { Camera, Upload, RefreshCw, AlertCircle, Loader2, CheckCircle2, FileImage } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Card, CardContent } from '@/components/ui/card';
import { ExtractedData, OCRProgress, CameraError } from '@/types/verification.types';
import * as pdfjsLib from 'pdfjs-dist';

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

/**
 * Convert Blob to Base64 string
 */
const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        resolve(result);
      } else {
        reject(new Error('Failed to convert blob to base64'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

interface IDScannerProps {
  onCapture: (imageBase64: string, extractedData: ExtractedData) => void;
  onError?: (error: string) => void;
}

type InputMode = 'select' | 'camera' | 'upload';

export const IDScanner: React.FC<IDScannerProps> = ({ onCapture, onError }) => {
  const webcamRef = useRef<Webcam>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [inputMode, setInputMode] = useState<InputMode>('select');
  const [isProcessing, setIsProcessing] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [ocrProgress, setOcrProgress] = useState<OCRProgress | null>(null);
  const [cameraError, setCameraError] = useState<CameraError | null>(null);
  const [showInstructions, setShowInstructions] = useState(true);

  /**
   * Convert PDF first page to image
   */
  const pdfToImage = useCallback(async (file: File): Promise<Blob> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1);
    
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    
    if (!context) {
      throw new Error('Failed to get canvas context');
    }
    
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    
    await page.render({
      canvasContext: context,
      viewport: viewport,
      canvas: canvas,
    }).promise;
    
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to convert PDF to image'));
        }
      }, 'image/jpeg', 0.95);
    });
  }, []);

  /**
   * Handle file upload (PDF/JPG/JPEG/PNG)
   */
  const handleFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setIsProcessing(true);
      setOcrProgress({ status: 'initializing', progress: 0 });

      let imageBlob: Blob;

      // Check file type
      if (file.type === 'application/pdf') {
        // Convert PDF to image
        setOcrProgress({ status: 'loading', progress: 0.1 });
        imageBlob = await pdfToImage(file);
      } else if (file.type.startsWith('image/')) {
        // Use image directly
        imageBlob = file;
      } else {
        throw new Error('Unsupported file type. Please upload PDF, JPG, JPEG, or PNG.');
      }

      // Convert to base64 for preview
      const imageBase64 = await blobToBase64(imageBlob);
      setCapturedImage(imageBase64);

      // Create empty extracted data (no OCR processing)
      const extractedData: ExtractedData = {
        name: '',
        rollNumber: '',
        rawText: '',
        confidence: 100, // No OCR, perfect "confidence" for image capture
      };

      setOcrProgress({ status: 'complete', progress: 1 });
      
      // Small delay to show success state
      setTimeout(() => {
        onCapture(imageBase64, extractedData);
      }, 500);

    } catch (error) {
      console.error('File upload error:', error);
      onError?.(error instanceof Error ? error.message : 'Failed to process uploaded file');
      setIsProcessing(false);
      setCapturedImage(null);
      setOcrProgress(null);
      
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [onCapture, onError, pdfToImage]);

  /**
   * Flip image horizontally to correct mirror effect from front camera
   * The webcam preview is mirrored for user comfort, but we need to un-mirror
   * the captured image so OCR can read the text correctly
   */
  const flipImageHorizontally = useCallback((imageDataUrl: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        // Create canvas with same dimensions as image
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        
        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }

        // Flip horizontally: translate and scale
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        
        // Draw flipped image
        ctx.drawImage(img, 0, 0);
        
        // Convert back to data URL
        resolve(canvas.toDataURL('image/jpeg', 0.95));
      };
      img.onerror = () => reject(new Error('Failed to load image for flipping'));
      img.src = imageDataUrl;
    });
  }, []);

  const handleUserMedia = useCallback(() => {
    console.log('✅ Camera access granted');
    setCameraError(null);
    setShowInstructions(true);
  }, []);

  const handleUserMediaError = useCallback((error: string | DOMException) => {
    console.error('Camera error:', error);
    
    let errorType: CameraError['type'] = 'unknown';
    let errorMessage = 'Unable to access camera. Please check permissions.';

    if (typeof error === 'object' && 'name' in error) {
      switch (error.name) {
        case 'NotAllowedError':
        case 'PermissionDeniedError':
          errorType = 'permission-denied';
          errorMessage = 'Camera permission denied. Please enable camera access in your browser settings.';
          break;
        case 'NotFoundError':
        case 'DevicesNotFoundError':
          errorType = 'not-found';
          errorMessage = 'No camera found. Please connect a camera device.';
          break;
        case 'NotReadableError':
        case 'TrackStartError':
          errorType = 'not-readable';
          errorMessage = 'Camera is in use by another application. Please close other apps using the camera.';
          break;
      }
    }

    setCameraError({ type: errorType, message: errorMessage });
    onError?.(errorMessage);
  }, [onError]);

  const captureImage = useCallback(async () => {
    if (!webcamRef.current) {
      onError?.('Camera not ready. Please try again.');
      return;
    }

    try {
      setShowInstructions(false);
      
      // Capture image from webcam (mirrored for display)
      const mirroredImageSrc = webcamRef.current.getScreenshot();
      
      if (!mirroredImageSrc) {
        onError?.('Failed to capture image. Please try again.');
        return;
      }

      // Flip image horizontally to correct mirror effect for OCR
      // This ensures text on ID card is readable by OCR
      const flippedImageSrc = await flipImageHorizontally(mirroredImageSrc);

      // Show the flipped (corrected) image to user
      setCapturedImage(flippedImageSrc);
      setIsProcessing(true);
      setOcrProgress({ status: 'initializing', progress: 0 });

      // Convert flipped image to blob
      const response = await fetch(flippedImageSrc);
      const blob = await response.blob();

      // Convert to base64 for storage
      const imageBase64 = await blobToBase64(blob);

      // Create empty extracted data (no OCR processing)
      const extractedData: ExtractedData = {
        name: '',
        rollNumber: '',
        rawText: '',
        confidence: 100, // No OCR, perfect "confidence" for image capture
      };

      setOcrProgress({ status: 'complete', progress: 1 });
      
      // Small delay to show success state
      setTimeout(() => {
        onCapture(imageBase64, extractedData);
      }, 500);

    } catch (error) {
      console.error('Capture/OCR error:', error);
      onError?.(error instanceof Error ? error.message : 'Failed to process ID card');
      setIsProcessing(false);
      setCapturedImage(null);
      setOcrProgress(null);
    }
  }, [onCapture, onError, flipImageHorizontally]);

  const retryCapture = useCallback(() => {
    setCapturedImage(null);
    setIsProcessing(false);
    setOcrProgress(null);
    setShowInstructions(true);
    setInputMode('select');
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleKeyPress = useCallback((event: KeyboardEvent) => {
    if (event.code === 'Space' && inputMode === 'camera' && !isProcessing && !capturedImage) {
      event.preventDefault();
      captureImage();
    }
  }, [inputMode, isProcessing, capturedImage, captureImage]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [handleKeyPress]);

  return (
    <div className="relative w-full max-w-4xl mx-auto">
      {/* Mode Selection */}
      {inputMode === 'select' && !capturedImage && (
        <div className="space-y-6">
          <div className="text-center mb-8">
            <h3 className="text-2xl font-semibold mb-2">Upload Your ID Card</h3>
            <p className="text-muted-foreground">
              Choose how you'd like to provide your student ID card
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* File Upload Option */}
            <Card className="cursor-pointer hover:border-primary transition-colors" onClick={() => fileInputRef.current?.click()}>
              <CardContent className="pt-6 pb-6 text-center">
                <div className="mb-4 flex justify-center">
                  <div className="rounded-full bg-primary/10 p-6">
                    <Upload className="h-12 w-12 text-primary" />
                  </div>
                </div>
                <h4 className="text-lg font-semibold mb-2">Upload File</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  Upload a photo or PDF of your ID card
                </p>
                <p className="text-xs text-muted-foreground">
                  Supports: PDF, JPG, JPEG, PNG
                </p>
              </CardContent>
            </Card>

            {/* Camera Option */}
            <Card className="cursor-pointer hover:border-primary transition-colors" onClick={() => setInputMode('camera')}>
              <CardContent className="pt-6 pb-6 text-center">
                <div className="mb-4 flex justify-center">
                  <div className="rounded-full bg-primary/10 p-6">
                    <Camera className="h-12 w-12 text-primary" />
                  </div>
                </div>
                <h4 className="text-lg font-semibold mb-2">Use Camera</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  Take a photo using your webcam
                </p>
                <p className="text-xs text-muted-foreground">
                  Position ID in front of camera
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>
      )}

      {/* Camera View */}
      {inputMode === 'camera' && !capturedImage && (
        <>
          {/* Camera Error Alert */}
          {cameraError && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <p className="font-semibold">{cameraError.message}</p>
                <p className="text-sm mt-2">
                  {cameraError.type === 'permission-denied' && (
                    <>To enable camera access:
                      <br />• Click the camera icon in your browser's address bar
                      <br />• Or go to browser Settings → Privacy → Camera permissions
                    </>
                  )}
                </p>
              </AlertDescription>
            </Alert>
          )}

          <div className="relative bg-black rounded-lg overflow-hidden shadow-2xl">
            {!cameraError && (
              <>
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  screenshotFormat="image/jpeg"
                  screenshotQuality={0.95}
                  videoConstraints={{
                    width: 1920,
                    height: 1080,
                    facingMode: 'user',
                  }}
                  onUserMedia={handleUserMedia}
                  onUserMediaError={handleUserMediaError}
                  className="w-full h-auto"
                  mirrored
                />

                {/* ID Card Overlay Guide */}
                {showInstructions && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="relative">
                      {/* ID Card Frame */}
                      <div className="w-[400px] h-[250px] border-4 border-dashed border-white/60 rounded-xl shadow-lg">
                        <div className="absolute -top-3 -left-3 w-6 h-6 border-t-4 border-l-4 border-white rounded-tl-lg"></div>
                        <div className="absolute -top-3 -right-3 w-6 h-6 border-t-4 border-r-4 border-white rounded-tr-lg"></div>
                        <div className="absolute -bottom-3 -left-3 w-6 h-6 border-b-4 border-l-4 border-white rounded-bl-lg"></div>
                        <div className="absolute -bottom-3 -right-3 w-6 h-6 border-b-4 border-r-4 border-white rounded-br-lg"></div>
                      </div>
                      
                      {/* Instructions Text */}
                      <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 whitespace-nowrap">
                        <p className="text-white text-lg font-semibold text-center drop-shadow-lg">
                          Position your ID card within the frame
                        </p>
                        <p className="text-white/80 text-sm text-center mt-1 drop-shadow-md">
                          Mirror effect will be auto-corrected • Hold steady
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* No Camera View */}
            {cameraError && (
              <div className="w-full aspect-video bg-gray-900 flex items-center justify-center">
                <div className="text-center text-gray-400">
                  <Camera className="h-16 w-16 mx-auto mb-4 opacity-50" />
                  <p>Camera not available</p>
                </div>
              </div>
            )}
          </div>

          {/* Camera Controls */}
          <div className="mt-6 flex justify-center gap-4">
            <Button
              size="lg"
              variant="outline"
              onClick={() => setInputMode('select')}
            >
              Back
            </Button>
            {!cameraError && (
              <Button
                size="lg"
                onClick={captureImage}
                className="min-w-[200px]"
                aria-label="Capture ID card (Space key)"
              >
                <Camera className="mr-2 h-5 w-5" />
                Capture ID Card
              </Button>
            )}
          </div>

          {/* Keyboard Hint */}
          {!cameraError && (
            <p className="text-center text-sm text-muted-foreground mt-4">
              Press <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded text-xs">Space</kbd> to capture
            </p>
          )}
        </>
      )}

      {/* Captured Image Preview (for both camera and upload) */}
      {capturedImage && (
        <>
          <div className="relative bg-black rounded-lg overflow-hidden shadow-2xl">
            <img src={capturedImage} alt="Captured ID" className="w-full h-auto" />
            
            {/* Processing Overlay */}
            {isProcessing && (
              <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                <div className="text-center text-white px-6">
                  {ocrProgress && ocrProgress.progress < 1 && (
                    <>
                      <Loader2 className="h-12 w-12 animate-spin mx-auto mb-4" />
                      <p className="text-xl font-semibold mb-2">Processing ID card...</p>
                      <p className="text-sm text-white/80 mb-4">Extracting information</p>
                      <Progress 
                        value={ocrProgress.progress * 100} 
                        className="w-64 mx-auto"
                      />
                      <p className="text-xs text-white/60 mt-2">
                        {Math.round(ocrProgress.progress * 100)}%
                      </p>
                    </>
                  )}
                  
                  {ocrProgress && ocrProgress.progress >= 1 && (
                    <>
                      <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
                      <p className="text-xl font-semibold">ID Card Processed!</p>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Retry Button */}
          {!isProcessing && (
            <div className="mt-6 flex justify-center">
              <Button
                size="lg"
                variant="outline"
                onClick={retryCapture}
                className="min-w-[200px]"
              >
                <RefreshCw className="mr-2 h-5 w-5" />
                Try Different File/Photo
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
