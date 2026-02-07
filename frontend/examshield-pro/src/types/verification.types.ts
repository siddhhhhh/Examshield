/**
 * TypeScript interfaces for ID Card Verification System
 */

export interface ExtractedData {
  name: string;
  rollNumber: string;
  confidence: number; // OCR confidence score (0-100)
  rawText: string; // Full extracted text for debugging
  timestamp?: string;
}

export interface VerificationData {
  studentName: string;
  rollNumber: string;
  timestamp: string;
  verificationStatus: 'verified' | 'pending' | 'failed';
  idImageBase64?: string; // Optional: base64 encoded ID image
  confidence?: number;
  selfieImageBase64?: string; // Selfie for face verification
  faceMatchScore?: number; // Face similarity score (0-100)
  faceVerified?: boolean; // Whether face matched
}

export interface IDVerificationState {
  isVerified: boolean;
  examId: string | null; // Track which exam this verification is for
  studentData: {
    name: string;
    rollNumber: string;
  } | null;
  verificationTimestamp: string | null;
  idImageBase64: string | null;
  confidence: number | null;
  selfieImageBase64: string | null;
  faceMatchScore: number | null;
}

export interface OCRProgress {
  status: string;
  progress: number; // 0-1
}

export interface CameraError {
  type: 'permission-denied' | 'not-found' | 'not-readable' | 'unknown';
  message: string;
}

export interface ParsedIDData {
  name: string | null;
  rollNumber: string | null;
  alternativeLines?: string[]; // Fallback lines if regex fails
}
