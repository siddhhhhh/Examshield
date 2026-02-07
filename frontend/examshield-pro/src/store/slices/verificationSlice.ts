/**
 * Redux Slice for ID Verification State Management
 */

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { IDVerificationState } from '@/types/verification.types';

const initialState: IDVerificationState = {
  isVerified: false,
  examId: null,
  studentData: null,
  verificationTimestamp: null,
  idImageBase64: null,
  confidence: null,
  selfieImageBase64: null,
  faceMatchScore: null,
};

const verificationSlice = createSlice({
  name: 'verification',
  initialState,
  reducers: {
    setVerified: (
      state,
      action: PayloadAction<{
        name: string;
        rollNumber: string;
        examId: string;
        imageBase64?: string;
        confidence?: number;
        selfieImageBase64?: string;
        faceMatchScore?: number;
      }>
    ) => {
      state.isVerified = true;
      state.examId = action.payload.examId;
      state.studentData = {
        name: action.payload.name,
        rollNumber: action.payload.rollNumber,
      };
      state.verificationTimestamp = new Date().toISOString();
      state.idImageBase64 = action.payload.imageBase64 || null;
      state.confidence = action.payload.confidence || null;
      state.selfieImageBase64 = action.payload.selfieImageBase64 || null;
      state.faceMatchScore = action.payload.faceMatchScore || null;
    },
    
    clearVerification: (state) => {
      state.isVerified = false;
      state.examId = null;
      state.studentData = null;
      state.verificationTimestamp = null;
      state.idImageBase64 = null;
      state.confidence = null;
      state.selfieImageBase64 = null;
      state.faceMatchScore = null;
    },
    
    updateStudentData: (
      state,
      action: PayloadAction<{ name?: string; rollNumber?: string }>
    ) => {
      if (state.studentData) {
        if (action.payload.name !== undefined) {
          state.studentData.name = action.payload.name;
        }
        if (action.payload.rollNumber !== undefined) {
          state.studentData.rollNumber = action.payload.rollNumber;
        }
      }
    },
  },
});

export const { setVerified, clearVerification, updateStudentData } = verificationSlice.actions;
export default verificationSlice.reducer;
