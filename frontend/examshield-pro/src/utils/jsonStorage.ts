/**
 * JSON Storage Utility
 * Handles saving and retrieving ID verification data
 */

import { VerificationData } from '@/types/verification.types';

const STORAGE_KEY = 'examshield_id_verification';

/**
 * Save ID verification data to localStorage
 */
export const saveIDDataToLocalStorage = (data: VerificationData): void => {
  try {
    const jsonData = JSON.stringify(data, null, 2);
    localStorage.setItem(STORAGE_KEY, jsonData);
    console.log('✅ ID verification data saved to localStorage');
  } catch (error) {
    console.error('Failed to save ID data to localStorage:', error);
    throw new Error('Failed to save verification data');
  }
};

/**
 * Retrieve ID verification data from localStorage
 */
export const getIDDataFromLocalStorage = (): VerificationData | null => {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return null;
    return JSON.parse(data) as VerificationData;
  } catch (error) {
    console.error('Failed to retrieve ID data from localStorage:', error);
    return null;
  }
};

/**
 * Clear ID verification data from localStorage
 */
export const clearIDDataFromLocalStorage = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEY);
    console.log('🗑️ ID verification data cleared from localStorage');
  } catch (error) {
    console.error('Failed to clear ID data from localStorage:', error);
  }
};

/**
 * Download ID verification data as JSON file
 */
export const downloadIDDataAsJSON = (data: VerificationData): void => {
  try {
    const jsonString = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `student_verification_${data.rollNumber || 'unknown'}_${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
    console.log('📥 ID verification data downloaded as JSON');
  } catch (error) {
    console.error('Failed to download ID data as JSON:', error);
    throw new Error('Failed to download verification data');
  }
};

/**
 * Create verification data object
 */
export const createVerificationData = (
  name: string,
  rollNumber: string,
  imageBase64?: string,
  confidence?: number,
  selfieImageBase64?: string,
  faceMatchScore?: number
): VerificationData => {
  return {
    studentName: name,
    rollNumber: rollNumber,
    timestamp: new Date().toISOString(),
    verificationStatus: 'verified',
    idImageBase64: imageBase64,
    confidence: confidence,
    selfieImageBase64: selfieImageBase64,
    faceMatchScore: faceMatchScore,
    faceVerified: faceMatchScore !== undefined && faceMatchScore >= 60,
  };
};

/**
 * Save ID data with both localStorage and optional download
 */
export const saveIDDataToJSON = (
  data: VerificationData,
  options: { downloadFile?: boolean } = {}
): void => {
  // Save to localStorage
  saveIDDataToLocalStorage(data);

  // Optionally download as file
  if (options.downloadFile) {
    downloadIDDataAsJSON(data);
  }
};
