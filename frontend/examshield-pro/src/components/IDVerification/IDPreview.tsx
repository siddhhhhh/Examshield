/**
 * ID Preview Component
 * Displays captured ID card and allows manual entry of name and roll number
 * Face verification provides the actual security - no OCR validation needed
 */

import React, { useState } from 'react';
import { CheckCircle, Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ExtractedData } from '@/types/verification.types';
import { cn } from '@/lib/utils';

interface IDPreviewProps {
  imageBase64: string;
  extractedData: ExtractedData;
  onConfirm: (name: string, rollNumber: string) => void;
  onRetake: () => void;
  isSubmitting?: boolean;
}

export const IDPreview: React.FC<IDPreviewProps> = ({
  imageBase64,
  extractedData,
  onConfirm,
  onRetake,
  isSubmitting = false,
}) => {
  const [name, setName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [showImage, setShowImage] = useState(false);

  const isFormValid = name.trim().length > 0 && rollNumber.trim().length > 0;

  const handleConfirm = () => {
    if (!isFormValid) return;
    onConfirm(name.trim(), rollNumber.trim());
  };

  const handleKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && isFormValid && !isSubmitting) {
      handleConfirm();
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto">
      {/* Info Alert */}
      <Alert className="mb-6 border-blue-500 bg-blue-500/10">
        <AlertDescription>
          <span className="font-semibold text-blue-600 dark:text-blue-400">
            📋 Enter Your Details
          </span>
          <br />
          <span className="text-sm">
            Please enter your name and roll number as shown on your ID card. Your face will be verified in the next step to ensure security.
          </span>
        </AlertDescription>
      </Alert>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Captured Image */}
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5" />
              Captured ID Card
            </CardTitle>
            <CardDescription>
              Click to view full size
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div 
              className="relative cursor-pointer group overflow-hidden rounded-lg border-2 border-border hover:border-primary transition-colors"
              onClick={() => setShowImage(!showImage)}
            >
              <img 
                src={imageBase64} 
                alt="Captured ID Card" 
                className="w-full h-auto"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                <p className="text-white opacity-0 group-hover:opacity-100 transition-opacity font-semibold">
                  Click to {showImage ? 'minimize' : 'enlarge'}
                </p>
              </div>
            </div>

            {/* OCR Confidence Badge */}
            <div className="mt-4">
              <p className="text-sm text-muted-foreground text-center">
                ID card stored for verification
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Right: Extracted Data Form */}
        <Card>
          <CardHeader>
            <CardTitle>Verification Details</CardTitle>
            <CardDescription>
              Enter your details as shown on your ID card
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Name Field */}
            <div className="space-y-2">
              <Label htmlFor="name">Student Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Enter your full name as shown on ID card"
                className={cn(
                  !name.trim() && 'border-amber-500 focus-visible:ring-amber-500'
                )}
                aria-label="Student name"
              />
              {!name.trim() && (
                <p className="text-sm text-amber-600 dark:text-amber-400">
                  This field is required
                </p>
              )}
            </div>

            {/* Roll Number Field */}
            <div className="space-y-2">
              <Label htmlFor="rollNumber">Roll Number / Student ID</Label>
              <Input
                id="rollNumber"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                onKeyPress={handleKeyPress}
                placeholder="Enter your roll number as shown on ID card"
                className={cn(
                  !rollNumber.trim() && 'border-amber-500 focus-visible:ring-amber-500'
                )}
                aria-label="Roll number or student ID"
              />
              {!rollNumber.trim() && (
                <p className="text-sm text-amber-600 dark:text-amber-400">
                  This field is required
                </p>
              )}
            </div>

            {/* Security Info Box */}
            <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3 text-sm">
              <p className="font-semibold text-green-600 dark:text-green-400 mb-1">
                🔒 Face Verification Security
              </p>
              <p className="text-muted-foreground">
                Your security is ensured by matching your live face with the photo on your ID card. The face verification step will confirm your identity.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-4">
              <Button
                variant="outline"
                onClick={onRetake}
                disabled={isSubmitting}
                className="flex-1"
              >
                Retake Photo
              </Button>
              <Button
                onClick={handleConfirm}
                disabled={!isFormValid || isSubmitting}
                className="flex-1"
              >
                {isSubmitting ? (
                  <>
                    <div className="h-4 w-4 mr-2 animate-spin rounded-full border-2 border-background border-t-foreground" />
                    Processing...
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Continue to Face Verification
                  </>
                )}
              </Button>
            </div>

            {/* Keyboard Hint */}
            {isFormValid && !isSubmitting && (
              <p className="text-center text-xs text-muted-foreground">
                Press <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded text-xs">Enter</kbd> to confirm
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Full-size Image Modal */}
      {showImage && (
        <div 
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setShowImage(false)}
        >
          <div className="relative max-w-7xl max-h-full">
            <img 
              src={imageBase64} 
              alt="ID Card Full Size" 
              className="max-w-full max-h-[90vh] object-contain"
            />
            <Button
              variant="secondary"
              className="absolute top-4 right-4"
              onClick={() => setShowImage(false)}
            >
              Close
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
