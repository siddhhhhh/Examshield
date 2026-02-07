/**
 * Custom hook to handle navigation to exam with verification check
 */

import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from '@/store';
import { useToast } from './use-toast';

export const useExamNavigation = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isVerified, examId: verifiedExamId } = useSelector((state: RootState) => state.verification);

  /**
   * Navigate to exam, redirecting through verification if needed
   * ALWAYS requires fresh verification before EVERY exam attempt
   */
  const navigateToExam = (examId: string | number) => {
    // ALWAYS require fresh ID verification before every exam
    // This ensures security and prevents bypassing verification
    toast({
      title: "ID Verification Required",
      description: "Please scan your ID card before starting this exam",
    });
    
    navigate(`/exam/${examId}/verify-id`);
  };

  /**
   * Check if user can start exam immediately
   * Always returns false - verification required for EVERY exam attempt
   */
  const canStartExamDirectly = (examId: string | number): boolean => {
    // Always require fresh verification before every exam
    return false;
  };

  return {
    navigateToExam,
    canStartExamDirectly,
    isVerified,
  };
};
