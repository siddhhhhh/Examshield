/**
 * Face Verification Utility
 * Uses face-api.js for client-side face detection and comparison
 */

import * as faceapi from '@vladmandic/face-api';

let isModelLoaded = false;
const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model';

/**
 * Load face-api models (lazy loaded, one-time)
 */
export const loadFaceModels = async (
  onProgress?: (status: string, progress: number) => void
): Promise<void> => {
  if (isModelLoaded) return;

  try {
    onProgress?.('Loading face detection models...', 0.2);
    
    // Load required models for face detection and recognition
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]);

    isModelLoaded = true;
    onProgress?.('Face models loaded', 1);
  } catch (error) {
    console.error('Failed to load face-api models:', error);
    throw new Error('Failed to load face recognition models. Please check your internet connection.');
  }
};

/**
 * Detect face in image and return descriptor
 */
export const detectFace = async (
  imageSource: HTMLImageElement | HTMLCanvasElement | string
): Promise<Float32Array | null> => {
  try {
    // Ensure models are loaded
    if (!isModelLoaded) {
      await loadFaceModels();
    }

    // Load image if URL provided
    let imgElement: HTMLImageElement | HTMLCanvasElement;
    if (typeof imageSource === 'string') {
      imgElement = await faceapi.fetchImage(imageSource);
    } else {
      imgElement = imageSource;
    }

    // Detect face with landmarks and descriptor
    const detection = await faceapi
      .detectSingleFace(imgElement, new faceapi.TinyFaceDetectorOptions())
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) {
      return null;
    }

    return detection.descriptor;
  } catch (error) {
    console.error('Face detection error:', error);
    return null;
  }
};

/**
 * Compare two face descriptors and return similarity score (0-1)
 */
export const compareFaces = (
  descriptor1: Float32Array,
  descriptor2: Float32Array
): number => {
  // Calculate Euclidean distance between descriptors
  const distance = faceapi.euclideanDistance(descriptor1, descriptor2);
  
  // Convert distance to similarity percentage (0-100)
  // Lower distance = higher similarity
  // Typical threshold: < 0.6 is same person
  const similarity = Math.max(0, Math.min(100, (1 - distance) * 100));
  
  return similarity;
};

/**
 * Extract face from ID card image
 * Returns face descriptor if found
 */
export const extractFaceFromIDCard = async (
  idImageBase64: string,
  onProgress?: (status: string) => void
): Promise<Float32Array | null> => {
  try {
    onProgress?.('Detecting face on ID card...');
    
    const descriptor = await detectFace(idImageBase64);
    
    if (!descriptor) {
      onProgress?.('No face found on ID card');
      return null;
    }

    onProgress?.('Face extracted from ID card');
    return descriptor;
  } catch (error) {
    console.error('Failed to extract face from ID card:', error);
    return null;
  }
};

/**
 * Capture and detect face from webcam
 */
export const captureFaceFromWebcam = async (
  webcamImageBase64: string,
  onProgress?: (status: string) => void
): Promise<Float32Array | null> => {
  try {
    onProgress?.('Detecting your face...');
    
    const descriptor = await detectFace(webcamImageBase64);
    
    if (!descriptor) {
      onProgress?.('No face detected in selfie');
      return null;
    }

    onProgress?.('Face detected');
    return descriptor;
  } catch (error) {
    console.error('Failed to detect face in selfie:', error);
    return null;
  }
};

/**
 * Verify if selfie matches ID card photo
 */
export interface FaceVerificationResult {
  isMatch: boolean;
  similarity: number;
  idFaceDescriptor: Float32Array | null;
  selfieFaceDescriptor: Float32Array | null;
  error?: string;
}

export const verifyFaceMatch = async (
  idCardImageBase64: string,
  selfieImageBase64: string,
  threshold: number = 50, // Minimum similarity percentage (default 50% - balanced threshold)
  onProgress?: (status: string, progress: number) => void
): Promise<FaceVerificationResult> => {
  try {
    // Ensure models are loaded
    onProgress?.('Loading face recognition models...', 0.1);
    await loadFaceModels();

    // Extract face from ID card
    onProgress?.('Analyzing ID card photo...', 0.3);
    const idFaceDescriptor = await extractFaceFromIDCard(idCardImageBase64);
    
    if (!idFaceDescriptor) {
      return {
        isMatch: false,
        similarity: 0,
        idFaceDescriptor: null,
        selfieFaceDescriptor: null,
        error: 'No face detected on ID card. Please ensure the photo on your ID is clearly visible.',
      };
    }

    // Extract face from selfie
    onProgress?.('Analyzing your selfie...', 0.6);
    const selfieFaceDescriptor = await captureFaceFromWebcam(selfieImageBase64);
    
    if (!selfieFaceDescriptor) {
      return {
        isMatch: false,
        similarity: 0,
        idFaceDescriptor,
        selfieFaceDescriptor: null,
        error: 'No face detected in selfie. Please ensure your face is clearly visible and well-lit.',
      };
    }

    // Compare faces
    onProgress?.('Comparing faces...', 0.9);
    const similarity = compareFaces(idFaceDescriptor, selfieFaceDescriptor);
    const isMatch = similarity >= threshold;

    onProgress?.('Verification complete', 1.0);

    return {
      isMatch,
      similarity: Math.round(similarity * 10) / 10, // Round to 1 decimal
      idFaceDescriptor,
      selfieFaceDescriptor,
    };
  } catch (error) {
    console.error('Face verification error:', error);
    return {
      isMatch: false,
      similarity: 0,
      idFaceDescriptor: null,
      selfieFaceDescriptor: null,
      error: error instanceof Error ? error.message : 'Face verification failed',
    };
  }
};

/**
 * Check if face-api models are loaded
 */
export const areModelsLoaded = (): boolean => {
  return isModelLoaded;
};
