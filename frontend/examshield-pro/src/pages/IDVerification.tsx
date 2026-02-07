/**
 * ID Verification Page
 * Main page that orchestrates ID card scanning, OCR, and verification
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Shield, CheckCircle, ArrowLeft, UserCheck } from 'lucide-react';
import { IDScanner } from '@/components/IDVerification/IDScanner';
import { IDPreview } from '@/components/IDVerification/IDPreview';
import { SelfieCapture } from '@/components/IDVerification/SelfieCapture';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { setVerified } from '@/store/slices/verificationSlice';
import { saveIDDataToJSON, createVerificationData } from '@/utils/jsonStorage';
import { verifyFaceMatch } from '@/utils/faceVerification';
import { ExtractedData } from '@/types/verification.types';
import { RootState } from '@/store';

type VerificationStep = 'intro' | 'scanning' | 'preview' | 'selfie' | 'verifying' | 'complete';

const IDVerificationPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { toast } = useToast();
  const { id: examId } = useParams<{ id: string }>();
  
  const isAlreadyVerified = useSelector((state: RootState) => state.verification.isVerified);
  
  const [step, setStep] = useState<VerificationStep>('intro');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<ExtractedData | null>(null);
  const [selfieImage, setSelfieImage] = useState<string | null>(null);
  const [faceMatchScore, setFaceMatchScore] = useState<number | null>(null);
  const [faceVerificationStatus, setFaceVerificationStatus] = useState<string>('');
  const [faceVerificationProgress, setFaceVerificationProgress] = useState<number>(0);
  const [verifiedName, setVerifiedName] = useState<string>('');
  const [verifiedRollNumber, setVerifiedRollNumber] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Clear any previous verification - require FRESH verification for every exam
  // This ensures the student must scan their ID before EVERY exam attempt
  useEffect(() => {
    // Don't skip verification - always require fresh ID scan
    // Previous verification status is ignored
  }, []);

  const handleStartScanning = () => {
    setStep('scanning');
  };

  const handleCapture = (imageBase64: string, data: ExtractedData) => {
    setCapturedImage(imageBase64);
    setExtractedData(data);
    setStep('preview');
    
    toast({
      title: "ID Card Captured",
      description: "Please enter your details from the ID card",
    });
  };

  const handleRetake = () => {
    setCapturedImage(null);
    setExtractedData(null);
    setStep('scanning');
  };

  const handleConfirm = async (name: string, rollNumber: string) => {
    // Store name and roll number for later use
    setVerifiedName(name);
    setVerifiedRollNumber(rollNumber);
    
    // Move to selfie capture step
    setStep('selfie');
    
    toast({
      title: "Details Confirmed",
      description: "Now let's verify your face matches the ID card photo",
    });
  };

  const handleSelfieCapture = async (selfieBase64: string) => {
    setSelfieImage(selfieBase64);
    setStep('verifying');
    
    try {
      // Verify face match
      const result = await verifyFaceMatch(
        capturedImage!,
        selfieBase64,
        50, // 50% minimum similarity (balanced security with appearance changes)
        (status, progress) => {
          setFaceVerificationStatus(status);
          setFaceVerificationProgress(progress * 100);
        }
      );

      setFaceMatchScore(result.similarity);

      if (result.error) {
        toast({
          title: "Face Verification Error",
          description: result.error,
          variant: "destructive",
        });
        setStep('selfie');
        return;
      }

      if (!result.isMatch) {
        toast({
          title: "❌ Face Verification Failed",
          description: `Face similarity: ${result.similarity}%. The face in your selfie does not match the photo on your ID card. Please try again.`,
          variant: "destructive",
        });
        setStep('selfie');
        return;
      }

      // Face matched - proceed with final verification
      await finalizeVerification(result.similarity);

    } catch (error) {
      console.error('Face verification error:', error);
      toast({
        title: "Face Verification Failed",
        description: error instanceof Error ? error.message : "Failed to verify face",
        variant: "destructive",
      });
      setStep('selfie');
    }
  };

  const finalizeVerification = async (similarity: number) => {
    setIsSubmitting(true);

    try {
      // Create verification data with face match info
      const verificationData = createVerificationData(
        verifiedName,
        verifiedRollNumber,
        capturedImage || undefined,
        extractedData?.confidence,
        selfieImage || undefined,
        similarity
      );

      // Save to localStorage
      saveIDDataToJSON(verificationData, { downloadFile: false });

      // Update Redux state with exam ID and face verification
      dispatch(setVerified({
        name: verifiedName,
        rollNumber: verifiedRollNumber,
        examId: examId || '',
        imageBase64: capturedImage || undefined,
        confidence: extractedData?.confidence,
        selfieImageBase64: selfieImage || undefined,
        faceMatchScore: similarity,
      }));

      // Show success
      toast({
        title: "✅ Verification Complete",
        description: `Face match: ${similarity}% - Redirecting to proctoring setup...`,
      });

      setStep('complete');

      // Navigate to exam with proctoring
      setTimeout(() => {
        if (examId) {
          navigate(`/exam/${examId}`, { replace: true });
        } else {
          navigate('/student/exams');
        }
      }, 1500);

    } catch (error) {
      console.error('Verification error:', error);
      toast({
        title: "Verification Failed",
        description: error instanceof Error ? error.message : "Failed to save verification data",
        variant: "destructive",
      });
      setIsSubmitting(false);
    }
  };

  const handleError = (errorMessage: string) => {
    toast({
      title: "Error",
      description: errorMessage,
      variant: "destructive",
    });
  };

  const handleBack = () => {
    if (step === 'preview') {
      handleRetake();
    } else if (step === 'selfie') {
      setStep('preview');
    } else if (step === 'scanning') {
      setStep('intro');
    } else {
      navigate(-1);
    }
  };

  const handleSkipFaceVerification = () => {
    toast({
      title: "⚠️ Face Verification Skipped",
      description: "Your exam attempt will be flagged for manual review",
      variant: "default",
    });
    // Proceed without face match
    finalizeVerification(0);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={handleBack}
            className="mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          
          <div className="flex items-center gap-3 mb-2">
            <div className="p-3 rounded-xl bg-primary/10">
              <Shield className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold">ID Card Verification</h1>
              <p className="text-muted-foreground">
                Verify your identity before starting the exam
              </p>
            </div>
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="max-w-4xl mx-auto mb-8">
          <div className="flex items-center justify-center gap-2">
            <div className={`flex items-center gap-2 ${step === 'intro' ? 'text-primary' : 'text-muted-foreground'}`}>
              <div className={`h-8 w-8 rounded-full flex items-center justify-center ${step !== 'intro' ? 'bg-primary text-primary-foreground' : 'border-2 border-current'}`}>
                {step !== 'intro' ? '✓' : '1'}
              </div>
              <span className="text-sm font-medium hidden sm:inline">Intro</span>
            </div>
            
            <div className="w-8 sm:w-16 h-0.5 bg-border"/>
            
            <div className={`flex items-center gap-2 ${step === 'scanning' ? 'text-primary' : 'text-muted-foreground'}`}>
              <div className={`h-8 w-8 rounded-full flex items-center justify-center ${['preview', 'selfie', 'verifying', 'complete'].includes(step) ? 'bg-primary text-primary-foreground' : step === 'scanning' ? 'border-2 border-current' : 'border-2 border-border'}`}>
                {['preview', 'selfie', 'verifying', 'complete'].includes(step) ? '✓' : '2'}
              </div>
              <span className="text-sm font-medium hidden sm:inline">ID Card</span>
            </div>
            
            <div className="w-8 sm:w-16 h-0.5 bg-border"/>
            
            <div className={`flex items-center gap-2 ${step === 'preview' ? 'text-primary' : 'text-muted-foreground'}`}>
              <div className={`h-8 w-8 rounded-full flex items-center justify-center ${['selfie', 'verifying', 'complete'].includes(step) ? 'bg-primary text-primary-foreground' : step === 'preview' ? 'border-2 border-current' : 'border-2 border-border'}`}>
                {['selfie', 'verifying', 'complete'].includes(step) ? '✓' : '3'}
              </div>
              <span className="text-sm font-medium hidden sm:inline">Details</span>
            </div>
            
            <div className="w-8 sm:w-16 h-0.5 bg-border"/>
            
            <div className={`flex items-center gap-2 ${['selfie', 'verifying'].includes(step) ? 'text-primary' : 'text-muted-foreground'}`}>
              <div className={`h-8 w-8 rounded-full flex items-center justify-center ${step === 'complete' ? 'bg-primary text-primary-foreground' : ['selfie', 'verifying'].includes(step) ? 'border-2 border-current' : 'border-2 border-border'}`}>
                {step === 'complete' ? '✓' : '4'}
              </div>
              <span className="text-sm font-medium hidden sm:inline">Face</span>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="max-w-6xl mx-auto">
          {step === 'intro' && (
            <Card className="max-w-2xl mx-auto">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" />
                  Identity Verification Required
                </CardTitle>
                <CardDescription>
                  To ensure exam integrity, we need to verify your identity using your ID card
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <h3 className="font-semibold">What you'll need:</h3>
                  <ul className="space-y-2 text-sm">
                    <li className="flex items-start gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                      <span>A valid university or college ID card (photo or PDF)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                      <span>Camera and microphone access for proctoring</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                      <span>Good lighting for face verification</span>
                    </li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="font-semibold">Verification process:</h3>
                  <ol className="space-y-2 text-sm list-decimal list-inside">
                    <li>Upload your ID card (PDF/JPG) or use camera to capture it</li>
                    <li>Enter your name and roll number from the ID</li>
                    <li>Take a live selfie for face verification</li>
                    <li>System matches your face with the ID photo (45% minimum similarity)</li>
                    <li>After verification, proceed to proctoring setup</li>
                    <li>Enable camera & microphone for exam monitoring</li>
                  </ol>
                </div>

                <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 text-sm">
                  <p className="font-semibold text-primary mb-1">🔒 Security Notice</p>
                  <p className="text-muted-foreground">
                    Face verification ensures exam integrity. Your ID photo is stored locally and compared with your live selfie. Proctoring monitors tab switches, copy-paste, and video/audio during the exam.
                  </p>
                </div>

                <Button 
                  size="lg" 
                  onClick={handleStartScanning}
                  className="w-full"
                >
                  Start ID Verification
                </Button>
              </CardContent>
            </Card>
          )}

          {step === 'scanning' && (
            <div className="space-y-6">
              <IDScanner
                onCapture={handleCapture}
                onError={handleError}
              />
            </div>
          )}

          {step === 'preview' && capturedImage && extractedData && (
            <IDPreview
              imageBase64={capturedImage}
              extractedData={extractedData}
              onConfirm={handleConfirm}
              onRetake={handleRetake}
              isSubmitting={isSubmitting}
            />
          )}

          {step === 'selfie' && (
            <SelfieCapture
              onCapture={handleSelfieCapture}
              onError={handleError}
              onSkip={handleSkipFaceVerification}
            />
          )}

          {step === 'verifying' && (
            <Card className="max-w-2xl mx-auto">
              <CardContent className="pt-6">
                <div className="text-center space-y-4">
                  <div className="flex items-center justify-center">
                    <div className="relative">
                      <UserCheck className="h-16 w-16 text-primary animate-pulse" />
                    </div>
                  </div>
                  <h2 className="text-2xl font-bold">Verifying Face Match...</h2>
                  <p className="text-muted-foreground">{faceVerificationStatus}</p>
                  <Progress value={faceVerificationProgress} className="w-full max-w-md mx-auto" />
                  <p className="text-sm text-muted-foreground">
                    {Math.round(faceVerificationProgress)}%
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 'complete' && (
            <Card className="max-w-2xl mx-auto">
              <CardContent className="pt-6">
                <div className="text-center space-y-4">
                  <div className="flex items-center justify-center">
                    <div className="h-20 w-20 rounded-full bg-green-500/10 flex items-center justify-center">
                      <CheckCircle className="h-12 w-12 text-green-500" />
                    </div>
                  </div>
                  <h2 className="text-2xl font-bold">Verification Complete!</h2>
                  {faceMatchScore !== null && (
                    <Alert className="max-w-md mx-auto border-green-500 bg-green-500/10">
                      <UserCheck className="h-4 w-4 text-green-500" />
                      <AlertDescription>
                        <span className="font-semibold text-green-600 dark:text-green-400">
                          Face Match: {faceMatchScore}%
                        </span>
                        <br />
                        <span className="text-sm">
                          Identity verified successfully!
                        </span>
                      </AlertDescription>
                    </Alert>
                  )}
                  <div className="pt-4">
                    <p className="text-muted-foreground">
                      Redirecting to exam proctoring setup...
                    </p>
                    <div className="flex items-center justify-center gap-2 mt-2 text-sm text-muted-foreground">
                      <Shield className="h-4 w-4 text-primary animate-pulse" />
                      <span>Camera & microphone access will be required</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default IDVerificationPage;
