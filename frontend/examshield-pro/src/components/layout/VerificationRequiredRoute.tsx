/**
 * Verification Required Route Wrapper
 * Ensures ID verification is completed before accessing exam pages
 * Verification is one-time use per exam attempt (cleared when student enters exam)
 */

import React from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from '@/store';

interface VerificationRequiredRouteProps {
  children: React.ReactNode;
}

export const VerificationRequiredRoute: React.FC<VerificationRequiredRouteProps> = ({ children }) => {
  const { id: examId } = useParams<{ id: string }>();
  const { isVerified, examId: verifiedExamId } = useSelector((state: RootState) => state.verification);

  // Check if verified AND verification is for THIS specific exam
  // Verification expires after being used once
  const isVerifiedForThisExam = isVerified && verifiedExamId === examId;

  // If not verified for this exam, redirect to verification page
  if (!isVerifiedForThisExam && examId) {
    return <Navigate to={`/exam/${examId}/verify-id`} replace />;
  }

  return <>{children}</>;
};
