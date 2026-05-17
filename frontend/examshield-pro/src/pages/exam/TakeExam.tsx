import { useEffect, useCallback, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useParams } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/hooks/useAppDispatch";
import {
  startExam, selectAnswer, setSaveStatus, toggleFlag,
  goToQuestion, nextQuestion, prevQuestion, tick, submitExam, restoreState, resetExam,
  setFullscreenConfirmationShown, resetFullscreenState,
} from "@/store/slices/examSlice";
import { addExamAttempt, addAuditEvent, addIntegrityAlert } from "@/store/slices/dataSlice";
import { clearVerification } from "@/store/slices/verificationSlice";
import { useOfflineSync } from "@/hooks/useOfflineSync";
import { useExamPersistence } from "@/hooks/useExamPersistence";
import { useExamProctor } from "@/hooks/useExamProctor";
import { useMediaProctor } from "@/hooks/useMediaProctor";
import { useFullscreenLockdown } from "@/hooks/useFullscreenLockdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Shield, Clock, Flag, ChevronLeft, ChevronRight,
  CheckCircle, WifiOff, Wifi, Save, Send, AlertTriangle,
  Database, RefreshCw, Timer, Camera, CameraOff, Mic, MicOff,
  Video, ShieldCheck, ShieldAlert,
} from "lucide-react";
import { questionSlide } from "@/lib/animations";
import { seededShuffle, autoGradeAttempt } from "@/lib/examUtils";
import { FullscreenConfirmModal } from "@/components/shared/FullscreenConfirmModal";
import { FullscreenExitWarningModal } from "@/components/shared/FullscreenExitWarningModal";
import { FullscreenStatusIndicator } from "@/components/shared/FullscreenStatusIndicator";
import { exitFullscreen } from "@/utils/fullscreenUtils";
import { useToast } from "@/hooks/use-toast";

import * as attemptsApi from "@/lib/api";
import { getSocket, closeSocket } from "@/lib/socket";
import type { Exam, Question } from "@/data/mockData";
import AdaptiveTakeExam from "@/pages/exam/AdaptiveTakeExam";

function mapAttemptQuestionsToQuestions(
  items: attemptsApi.AttemptQuestionItem[],
  examId: string
): Question[] {
  const typeMap: Record<string, Question["type"]> = {
    multiple_choice: "mcq",
    true_false: "true-false",
    short_answer: "others",
  };
  return items.map((item) => {
    const q = item.question;
    const type = typeMap[q.questionType] ?? "others";
    const opts = q.options;
    const options = Array.isArray(opts) ? opts as string[] : opts && typeof opts === "object" ? Object.values(opts) : [];
    return {
      id: q.id,
      examId,
      type,
      text: q.questionText,
      options,
      difficulty: (q.difficultyLevel === 1 ? "easy" : q.difficultyLevel === 3 ? "hard" : "medium") as Question["difficulty"],
      points: Number(q.points),
    };
  });
}

function attemptToExam(attempt: attemptsApi.ApiAttempt): Exam {
  const exam = attempt.exam;
  const baseMinutes = attempt.allocatedDurationMinutes ?? (exam && "durationMinutes" in exam ? exam.durationMinutes : 60);
  const extensionMinutes = attempt.timeExtensionsMinutes ?? 0;
  const totalDurationMinutes = baseMinutes + extensionMinutes;
  return {
    id: attempt.examId,
    title: exam?.title ?? "Exam",
    description: "",
    duration: totalDurationMinutes,
    totalQuestions: 0,
    status: "in-progress",
    date: attempt.serverStartTime,
    instructorId: "",
    courseCode: "",
    startTime: exam?.startTime,
    endTime: exam?.endTime,
  };
}

const TakeExam = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const {
    currentExam, questions, currentQuestionIndex, answers,
    flaggedQuestions, timeRemaining, examStatus, direction, fullscreenState,
  } = useAppSelector((s) => s.exam);
  const { user, accessToken } = useAppSelector((s) => s.auth);
  const allExams = useAppSelector((s) => s.data.exams);
  const allQuestions = useAppSelector((s) => s.data.questions);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [wasRestored, setWasRestored] = useState(false);
  const [proctoringReady, setProctoringReady] = useState(false); // Fullscreen states
  const [showFullscreenConfirm, setShowFullscreenConfirm] = useState(false);
  const [showFullscreenWarning, setShowFullscreenWarning] = useState(false);
  const [fullscreenReady, setFullscreenReady] = useState(false);
  const [preStartExam, setPreStartExam] = useState<Exam | null>(null);
  const [apiInitError, setApiInitError] = useState<string | null>(null);
  const [startingAttempt, setStartingAttempt] = useState(false);
  const hasInitialized = useRef(false);
  const { toast } = useToast();
  const answerVersionRef = useRef<Record<string, number>>({});
  const [backendAttemptId, setBackendAttemptId] = useState<string | null>(null);
  // CAT branch: when populated, the entire linear UI is skipped and AdaptiveTakeExam takes over.
  const [adaptiveExam, setAdaptiveExam] = useState<attemptsApi.ApiExam | null>(null);
  const [adaptiveRemainingSec, setAdaptiveRemainingSec] = useState(0);

  const clientAttemptId = `live-${id}-${user?.id || "anon"}`;
  const [attemptId, setAttemptId] = useState(clientAttemptId);
  const effectiveAttemptId = backendAttemptId ?? attemptId;

  // ── Tamper detection (tab-switch, copy/paste) ─────────────
  // Only enable proctoring when we have a backend attempt ID (real exam started)
  useExamProctor({
    attemptId: effectiveAttemptId,
    studentId: user?.id || "anonymous",
    enabled: proctoringReady && fullscreenReady && examStatus === "in-progress" && !!backendAttemptId,
    backendAttemptId: backendAttemptId,
  });

  // ── Audio/Video proctoring ────────────────────────────────
  const {
    videoRef,
    permissionStatus,
    isCameraOn,
    isMicOn,
    requestPermission,
    stopMedia,
  } = useMediaProctor({
    attemptId: effectiveAttemptId,
    studentId: user?.id || "anonymous",
    enabled: proctoringReady && fullscreenReady && examStatus === "in-progress",
  });

  // ── Fullscreen monitoring and enforcement ─────────────────
  const {
    isFullscreen: isFullscreenActive,
    exitAttempts,
    warningShown,
    isMobile,
    logFullscreenEvent: logFullscreenEventBase,
  } = useFullscreenLockdown({
    attemptId,
    studentId: user?.id || "anonymous",
    enabled: fullscreenReady && examStatus === "in-progress" && !!backendAttemptId,
    backendAttemptId: backendAttemptId,
    onWarningRequired: () => {
      setShowFullscreenWarning(true);
    },
    onAutoSubmitRequired: async () => {
      toast({
        title: "Exam Terminated",
        description: "Your exam has been terminated due to multiple fullscreen exit attempts.",
        variant: "destructive",
      });
      
      // Auto-submit the exam
      await handleAutoSubmit("fullscreen-violation");
      
      // Exit fullscreen
      try {
        await exitFullscreen();
      } catch (err) {
        console.error("Failed to exit fullscreen:", err);
      }
      
      // Navigate to dashboard with error message
      setTimeout(() => {
        navigate("/student/dashboard", {
          state: {
            message: "Exam terminated: Fullscreen mode violation",
            type: "error",
          },
        });
      }, 2000);
    },
    onFullscreenChange: (isActive) => {
      console.log("Fullscreen status changed:", isActive);
    },
  });

  // ── Offline-first sync hook (IndexedDB → server when back online) ───────
  const {
    isOnline,
    isHydrated,
    hydratedAnswers,
    pendingSync,
    isSyncing,
    persistAnswer,
  } = useOfflineSync({
    attemptId: effectiveAttemptId,
    studentId: user?.id || "anonymous",
    syncPendingToServer:
      accessToken && backendAttemptId
        ? async (payload) => {
            await attemptsApi.batchSyncAnswers(accessToken, backendAttemptId, payload);
          }
        : undefined,
  });

  // ── API: Check if exam can be started (max 1 attempt, not already completed) ─────────
  useEffect(() => {
    if (examStatus !== "idle" || !id || !accessToken || hasInitialized.current) return;
    let cancelled = false;
    (async () => {
      try {
        // Check if student already has a completed attempt for this exam
        const myAttempts = await attemptsApi.getMyAttemptsForExam(accessToken, id);
        if (cancelled) return;
        
        const completedAttempts = myAttempts.filter(
          (a) => a.status === "submitted" || a.status === "auto_submitted" || a.status === "graded"
        );
        
        if (completedAttempts.length > 0) {
          setApiInitError("You have already completed this exam. Maximum 1 attempt allowed per exam.");
          hasInitialized.current = true;
          return;
        }

        // Check for in-progress attempt (should not exist, but check anyway)
        const inProgress = await attemptsApi.getInProgressAttempt(accessToken, id);
        if (cancelled) return;
        if (inProgress?.attempt) {
          setApiInitError("An exam attempt is already in progress. Please contact support.");
          hasInitialized.current = true;
          return;
        }
      } catch (e) {
        if (!cancelled) setApiInitError(e instanceof Error ? e.message : "Failed to check exam status");
      }
      if (cancelled) return;

      const exam = allExams.find((e) => e.id === id);
      if (!exam) {
        setApiInitError("Exam not found. Start from your dashboard.");
        return;
      }
      try {
        const accommodations = await attemptsApi.listMyAccommodations(accessToken);
        const approved = accommodations.find(
          (a) => a.examId === id && a.status === "approved" && (a.timeExtensionMinutes ?? 0) > 0
        );
        const totalMinutes = exam.duration + (approved?.timeExtensionMinutes ?? 0);
        setPreStartExam({ ...exam, duration: totalMinutes });
      } catch {
        setPreStartExam(exam);
      }
    })();
    return () => { cancelled = true; };
  }, [id, examStatus, accessToken, dispatch, allExams]);

  // Update effectiveAttemptId when backendAttemptId changes
  useEffect(() => {
    if (backendAttemptId) {
      setAttemptId(backendAttemptId);
    }
  }, [backendAttemptId]);

  // ── Live presence: announce ourselves to instructors via /student socket ─
  // The instructor Monitor relies on this for the "online students" snapshot.
  // Best-effort; failure is silent.
  useEffect(() => {
    if (!accessToken || !id || !backendAttemptId) return;
    const socket = getSocket("student", accessToken);
    const emitJoin = () => socket.emit("join_exam", id, () => { /* ignore ack */ });
    if (socket.connected) emitJoin();
    socket.on("connect", emitJoin);
    return () => {
      socket.off("connect", emitJoin);
      // Don't disconnect the singleton — other tabs/pages may use it.
      // Disconnect on full unmount of the exam-taking session below (on submit / leave).
    };
  }, [accessToken, id, backendAttemptId]);

  // On unmount of the exam page (submit or navigate away), close the student socket so
  // the server fires `presence offline` for this student.
  useEffect(() => {
    return () => closeSocket("student");
  }, []);

  // ── Non-API: init from Redux (no token or already have preStartExam) ─
  useEffect(() => {
    if (examStatus !== "idle" || !id || accessToken || hasInitialized.current) return;
    const exam = allExams.find((e) => e.id === id);
    const examQuestions = allQuestions.filter((q) => q.examId === id);
    if (exam && examQuestions.length > 0) {
      const seed = `${user?.id || "anon"}-${id}`;
      dispatch(startExam({ exam, questions: seededShuffle(examQuestions, seed) }));
      hasInitialized.current = true;
    }
  }, [id, examStatus, dispatch, allExams, allQuestions, user?.id, accessToken]);

  // ── Timer persistence hook (crash/refresh recovery) ───────
  const { clearState: clearExamPersistence } = useExamPersistence({
    attemptId: effectiveAttemptId,
    remainingTime: timeRemaining,
    currentQuestionIndex,
    examId: id || "",
    exam: currentExam,
    questions: questions,
    gracePeriod: 30, // 30 seconds grace period
    onRestore: useCallback((restoredTime: number, restoredIndex: number) => {
      if (hasInitialized.current && examStatus === "in-progress") {
        dispatch(restoreState({ remainingTime: restoredTime, currentQuestionIndex: restoredIndex }));
        setWasRestored(true);
        // Auto-hide restoration banner after 5 seconds
        setTimeout(() => setWasRestored(false), 5000);
      }
    }, [dispatch, examStatus]),
  });

  // Auto-start exam immediately when camera/mic permissions are granted AND fullscreen is ready
  // Show fullscreen confirmation modal after permissions granted
  // Also check if exam was already completed before allowing start
  useEffect(() => {
    if (permissionStatus === "granted" && !proctoringReady && !fullscreenState.confirmationShown && currentExam && accessToken) {
      // Check if already completed before showing fullscreen modal
      (async () => {
        try {
          const myAttempts = await attemptsApi.getMyAttemptsForExam(accessToken, currentExam.id);
          const completedAttempts = myAttempts.filter(
            (a) => a.status === "submitted" || a.status === "auto_submitted" || a.status === "graded"
          );
          if (completedAttempts.length > 0) {
            setApiInitError("You have already completed this exam. Maximum 1 attempt allowed per exam.");
            setTimeout(() => {
              navigate("/student/exams");
            }, 2000);
            return;
          }
          
          // Always require fullscreen - show confirmation modal
          setProctoringReady(true);
          setShowFullscreenConfirm(true);
          dispatch(setFullscreenConfirmationShown(true));
          // Scroll to top for smooth transition
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (e) {
          console.error("Error checking exam status:", e);
          // Continue with exam start if check fails
          setProctoringReady(true);
          setShowFullscreenConfirm(true);
          dispatch(setFullscreenConfirmationShown(true));
        }
      })();
    }
  }, [permissionStatus, proctoringReady, fullscreenState.confirmationShown, dispatch, currentExam, accessToken, navigate]);

  // Mark as initialized after exam starts
  useEffect(() => {
    if (examStatus === "in-progress") {
      hasInitialized.current = true;
    }
  }, [examStatus]);

  // Hydrate Redux answers from IndexedDB after mount
  useEffect(() => {
    if (isHydrated && Object.keys(hydratedAnswers).length > 0 && examStatus === "in-progress") {
      Object.entries(hydratedAnswers).forEach(([questionId, answer]) => {
        dispatch(selectAnswer({ questionId, answer }));
      });
      // Mark as saved after hydration
      dispatch(setSaveStatus("saved"));
    }
  }, [isHydrated, hydratedAnswers, examStatus, dispatch]);

  // Timer - runs continuously even when offline (only after proctoring is ready)
  useEffect(() => {
    if (examStatus !== "in-progress" || !proctoringReady) return;
    const interval = setInterval(() => dispatch(tick()), 1000);
    return () => clearInterval(interval);
  }, [examStatus, dispatch, proctoringReady]);

  // Update save status based on online/offline
  useEffect(() => {
    if (!isOnline) {
      dispatch(setSaveStatus("offline"));
    } else if (pendingSync === 0) {
      dispatch(setSaveStatus("saved"));
    }
  }, [isOnline, pendingSync, dispatch]);

  // Redirect on submit + stop media + clear verification
  useEffect(() => {
    if (examStatus === "submitted") {
      stopMedia();
      // Clear verification after exam is submitted (requires new verification for next attempt)
      dispatch(clearVerification());
      navigate(`/exam/${id}/complete`);
    }
  }, [examStatus, navigate, id, stopMedia, dispatch]);

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.altKey && e.key === "n") {
        e.preventDefault();
        dispatch(nextQuestion());
      } else if (e.altKey && e.key === "p") {
        e.preventDefault();
        dispatch(prevQuestion());
      }
    },
    [dispatch]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // Clear verification on unmount (when navigating away from exam)
  // This ensures fresh verification required for next exam attempt  
  useEffect(() => {
    return () => {
      // Only clear if exam was started but not submitted
      if (examStatus === "in-progress") {
        dispatch(clearVerification());
      }
    };
  }, [examStatus, dispatch]);

  // ── CAT branch: render the adaptive runner instead of the linear UI ──
  if (adaptiveExam && backendAttemptId) {
    return (
      <AdaptiveTakeExam
        attemptId={backendAttemptId}
        exam={adaptiveExam}
        initialRemainingSeconds={adaptiveRemainingSec}
      />
    );
  }

  // ── Pre-exam permission gate ──────────────────────────────
  if (!proctoringReady && currentExam && questions.length > 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-lg w-full"
        >
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl gradient-primary mb-4">
              <Video className="h-8 w-8 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-2">Proctoring Setup</h1>
            <p className="text-muted-foreground">
              This exam requires camera and microphone access for integrity monitoring.
            </p>
          </div>

          <div className="card-premium p-6 rounded-2xl mb-6">
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              {currentExam.title}
            </h3>
            <div className="grid grid-cols-2 gap-3 text-sm mb-6">
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-muted-foreground text-xs">Duration</p>
                <p className="font-medium text-foreground">{currentExam.duration} min</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-muted-foreground text-xs">Questions</p>
                <p className="font-medium text-foreground">{questions.length}</p>
              </div>
            </div>

            {/* Camera preview */}
            <div className="relative mb-6 rounded-xl overflow-hidden bg-muted aspect-video">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              {permissionStatus === "pending" && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <CameraOff className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">Camera preview will appear here</p>
                  </div>
                </div>
              )}
              {permissionStatus === "denied" && (
                <div className="absolute inset-0 flex items-center justify-center bg-destructive/5">
                  <div className="text-center">
                    <ShieldAlert className="h-10 w-10 text-destructive mx-auto mb-2" />
                    <p className="text-sm text-destructive font-medium">Permission denied</p>
                    <p className="text-xs text-muted-foreground mt-1">Please enable camera & mic in browser settings</p>
                  </div>
                </div>
              )}
              {permissionStatus === "granted" && (
                <div className="absolute bottom-3 left-3 flex items-center gap-2">
                  <span className="flex items-center gap-1 text-xs bg-success/90 text-white px-2 py-1 rounded-full">
                    <Camera className="h-3 w-3" /> Camera ready
                  </span>
                  <span className="flex items-center gap-1 text-xs bg-success/90 text-white px-2 py-1 rounded-full">
                    <Mic className="h-3 w-3" /> Mic ready
                  </span>
                </div>
              )}
            </div>

            {/* What's monitored */}
            <div className="space-y-2 mb-6">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">What's monitored:</p>
              {[
                { icon: Camera, text: "Camera feed throughout exam" },
                { icon: Mic, text: "Microphone audio throughout exam" },
                { icon: ShieldCheck, text: "Tab switches & window focus changes" },
                { icon: Shield, text: "Copy/paste attempts are blocked & logged" },
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <item.icon className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>{item.text}</span>
                </div>
              ))}
            </div>

            {permissionStatus === "pending" && (
              <Button
                onClick={() => requestPermission()}
                className="w-full gradient-primary text-primary-foreground border-0 h-11"
              >
                <Camera className="h-4 w-4 mr-2" />
                Enable Camera & Microphone
              </Button>
            )}
            {permissionStatus === "granted" && !proctoringReady && (
              <div className="text-center py-4">
                <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  <span>Starting exam...</span>
                </div>
              </div>
            )}
            {permissionStatus === "denied" && (
              <div className="space-y-3">
                <Button
                  onClick={() => requestPermission()}
                  variant="outline"
                  className="w-full h-11"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Retry Permission
                </Button>
                <Button
                  onClick={() => setProctoringReady(true)}
                  variant="ghost"
                  className="w-full text-sm text-muted-foreground"
                >
                  Continue without camera (flagged)
                </Button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  // Pre-start (API): exam from list, need to start attempt after camera
  if (preStartExam && !currentExam) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-lg w-full">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl gradient-primary mb-4">
              <Video className="h-8 w-8 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-2">Before you start</h1>
            <p className="text-muted-foreground">Camera and microphone are required for this exam.</p>
          </div>
          <div className="card-premium p-6 rounded-2xl mb-6">
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              {preStartExam.title}
            </h3>
            <div className="grid grid-cols-2 gap-3 text-sm mb-6">
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-muted-foreground text-xs">Duration</p>
                <p className="font-medium text-foreground">{preStartExam.duration} min</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-muted-foreground text-xs">Questions</p>
                <p className="font-medium text-foreground">{preStartExam.totalQuestions}</p>
              </div>
            </div>
            {apiInitError && (
              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 mb-4">
                <p className="text-sm text-destructive">{apiInitError}</p>
              </div>
            )}
            <Button
              disabled={startingAttempt || !!apiInitError}
              className="w-full gradient-primary text-primary-foreground border-0 h-11"
              onClick={async () => {
                if (!accessToken || !id) return;
                
                // Check if already completed before starting
                try {
                  const myAttempts = await attemptsApi.getMyAttemptsForExam(accessToken, id);
                  const completedAttempts = myAttempts.filter(
                    (a) => a.status === "submitted" || a.status === "auto_submitted" || a.status === "graded"
                  );
                  if (completedAttempts.length > 0) {
                    setApiInitError("You have already completed this exam. Maximum 1 attempt allowed per exam.");
                    navigate("/student/exams");
                    return;
                  }
                } catch (e) {
                  setApiInitError(e instanceof Error ? e.message : "Failed to verify exam status");
                  return;
                }
                
                const granted = await requestPermission();
                if (!granted) return;
                setStartingAttempt(true);
                try {
                  const attempt = await attemptsApi.startAttempt(accessToken, id);
                  setBackendAttemptId(attempt.id);

                  // CAT branch — skip the linear questions fetch entirely.
                  if (attempt.exam?.deliveryMode === "adaptive") {
                    const totalMin = attempt.allocatedDurationMinutes + (attempt.timeExtensionsMinutes ?? 0);
                    setAdaptiveRemainingSec(totalMin * 60);
                    setAdaptiveExam(attempt.exam as attemptsApi.ApiExam);
                    setPreStartExam(null);
                  } else {
                    const qList = await attemptsApi.getAttemptQuestions(accessToken, attempt.id);
                    const mappedQuestions = mapAttemptQuestionsToQuestions(qList, attempt.examId);
                    const exam = attemptToExam(attempt);
                    dispatch(startExam({ exam, questions: mappedQuestions }));
                    setProctoringReady(true);
                    setPreStartExam(null);
                  }
                } catch (e) {
                  setApiInitError(e instanceof Error ? e.message : "Failed to start exam");
                } finally {
                  setStartingAttempt(false);
                }
              }}
            >
              {startingAttempt ? (
                <>Starting exam...</>
              ) : (
                <>
                  <Camera className="h-4 w-4 mr-2" />
                  Enable Camera & Microphone
                </>
              )}
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

  if (!currentExam || questions.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          {apiInitError ? (
            <>
              <p className="text-muted-foreground mb-4">{apiInitError}</p>
              <Button variant="outline" onClick={() => navigate("/student/dashboard")}>Back to dashboard</Button>
            </>
          ) : (
            <>
              <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto mb-4" />
              <p className="text-muted-foreground">Loading exam...</p>
            </>
          )}
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];
  const minutes = Math.floor(timeRemaining / 60);
  const seconds = timeRemaining % 60;
  const timerColor =
    minutes >= 10 ? "text-success" : minutes >= 5 ? "text-accent" : "text-destructive";
  const answeredCount = Object.keys(answers).length;
  const progress = (answeredCount / questions.length) * 100;

  // ── Answer handler: IndexedDB first (with version), then Redux, then server when online ──
  const handleSelectAnswer = (answer: string | number) => {
    dispatch(selectAnswer({ questionId: currentQuestion.id, answer }));
    persistAnswer(currentQuestion.id, answer);
    dispatch(setSaveStatus("saving"));
    if (backendAttemptId && accessToken) {
      const v = (answerVersionRef.current[currentQuestion.id] ?? 0) + 1;
      answerVersionRef.current[currentQuestion.id] = v;
      // For MCQ/true-false (numeric answers), store in answerData
      // For essay/short_answer (text answers), store in answerText
      const isNumericAnswer = typeof answer === "number" || (typeof answer === "string" && !isNaN(Number(answer)) && answer.trim() !== "");
      attemptsApi
        .saveAnswer(accessToken, backendAttemptId, {
          questionId: currentQuestion.id,
          version: v,
          answerText: isNumericAnswer ? undefined : (typeof answer === "string" ? answer : String(answer)),
          answerData: isNumericAnswer ? (typeof answer === "number" ? answer : Number(answer)) : undefined,
        })
        .catch(() => {});
    }
    setTimeout(() => {
      dispatch(setSaveStatus(navigator.onLine ? "saved" : "offline"));
    }, 500);
  };

  const handleSubmit = async () => {
    if (backendAttemptId && accessToken) {
      try {
        await attemptsApi.submitAttempt(accessToken, backendAttemptId);
      } catch (e) {
        // Still mark as submitted locally; instructor can review
      }
      clearExamPersistence();
      dispatch(submitExam());
      return;
    }
    if (currentExam && user) {
      const { autoScore, totalPoints, hasManualQuestions } = autoGradeAttempt(questions, answers);
      const submissionAttemptId = crypto.randomUUID();
      const now = new Date().toISOString();
      dispatch(addExamAttempt({
        id: submissionAttemptId,
        examId: currentExam.id,
        studentId: user.id,
        score: autoScore,
        totalScore: totalPoints,
        submittedAt: now,
        answers,
        gradingStatus: hasManualQuestions ? "pending-review" : "auto-graded",
      }));
      dispatch(addAuditEvent({
        id: crypto.randomUUID(),
        attemptId: submissionAttemptId,
        studentId: user.id,
        type: "start",
        timestamp: new Date(Date.now() - currentExam.duration * 60000).toISOString(),
        details: "Exam session started",
      }));
      const mcqCount = questions.filter((q) => q.type === "mcq" || q.type === "true-false").length;
      const essayCount = questions.filter((q) => q.type === "essay" || q.type === "others").length;
      dispatch(addAuditEvent({
        id: crypto.randomUUID(),
        attemptId: submissionAttemptId,
        studentId: user.id,
        type: "answer",
        timestamp: now,
        details: `${mcqCount} objective questions auto-graded${essayCount > 0 ? `, ${essayCount} essay(s) pending manual review` : ""}`,
      }));
      dispatch(addAuditEvent({
        id: crypto.randomUUID(),
        attemptId: submissionAttemptId,
        studentId: user.id,
        type: "submit",
        timestamp: now,
        details: `Exam submitted — ${Object.keys(answers).length}/${questions.length} answered`,
      }));
      clearExamPersistence();
    }
    dispatch(submitExam());
  };

  // Handle auto-submit due to fullscreen violation
  const handleAutoSubmit = async (reason: "fullscreen-violation") => {
    if (currentExam && user) {
      const { autoScore, totalPoints, hasManualQuestions } = autoGradeAttempt(questions, answers);

      const submissionAttemptId = crypto.randomUUID();
      const now = new Date().toISOString();

      dispatch(addExamAttempt({
        id: submissionAttemptId,
        examId: currentExam.id,
        studentId: user.id,
        score: autoScore,
        totalScore: totalPoints,
        submittedAt: now,
        answers,
        gradingStatus: hasManualQuestions ? "pending-review" : "auto-graded",
      }));

      // Log auto-submit audit event
      dispatch(addAuditEvent({
        id: crypto.randomUUID(),
        attemptId: submissionAttemptId,
        studentId: user.id,
        type: "exam-terminated-fullscreen",
        timestamp: now,
        details: `Exam auto-submitted due to ${reason}. ${Object.keys(answers).length}/${questions.length} questions answered. Score: ${autoScore}/${totalPoints}. Reason: Multiple fullscreen exit attempts (${fullscreenState.exitAttempts} violations).`,
      }));
      
      // Create CRITICAL integrity alert for instructor notification
      dispatch(addIntegrityAlert({
        id: crypto.randomUUID(),
        studentName: user.name,
        examTitle: currentExam.title,
        message: `🚨 CRITICAL: ${user.name}'s exam "${currentExam.title}" was automatically terminated due to multiple fullscreen exit attempts. Exam has been auto-submitted.`,
        severity: "critical",
        timestamp: now,
      }));

      // Clear persisted exam state
      clearExamPersistence();
    }

    dispatch(submitExam());
  };

  // Fullscreen modal handlers
  const handleFullscreenConfirm = () => {
    // Log fullscreen request
    if (logFullscreenEventBase) {
      void logFullscreenEventBase(
        "fullscreen-requested",
        `Student clicked 'Enter Fullscreen & Start Exam' for ${currentExam?.title || 'exam'}`,
        backendAttemptId
      );
    }
  };

  const handleFullscreenEntered = () => {
    setShowFullscreenConfirm(false);
    setFullscreenReady(true);
    
    // Log fullscreen entered event
    if (logFullscreenEventBase) {
      void logFullscreenEventBase(
        "fullscreen-entered",
        `Student successfully entered fullscreen mode and exam timer started for ${currentExam?.title || 'exam'}`,
        backendAttemptId
      );
    }
    
    toast({
      title: "Fullscreen Active",
      description: "Exam has started. Stay in fullscreen mode throughout the exam.",
    });
  };

  const handleFullscreenError = (error: string) => {
    console.error("Fullscreen error:", error);
    toast({
      title: "Fullscreen Required",
      description: error,
      variant: "destructive",
    });
  };

  const handleFullscreenCancel = () => {
    // User cancelled fullscreen - redirect to dashboard
    setShowFullscreenConfirm(false);
    dispatch(resetExam());
    dispatch(resetFullscreenState());
    navigate("/student/dashboard", {
      state: {
        message: "Exam cancelled: Fullscreen is required to take this exam.",
        type: "info",
      },
    });
  };

  const handleReturnToFullscreen = () => {
    setShowFullscreenWarning(false);
    
    // Log warning acknowledgment
    if (logFullscreenEventBase) {
      void logFullscreenEventBase(
        "fullscreen-warning-shown",
        `Student acknowledged fullscreen exit warning and returned to fullscreen. Warning count: ${fullscreenState.exitAttempts}. Next exit will terminate exam.`,
        backendAttemptId
      );
    }
    
    // Create integrity alert for instructor notification
    if (currentExam && user) {
      dispatch(addIntegrityAlert({
        id: crypto.randomUUID(),
        studentName: user.name,
        examTitle: currentExam.title,
        message: `${user.name} exited fullscreen during ${currentExam.title}. Warning issued (${fullscreenState.exitAttempts}/1).`,
        severity: "warning",
        timestamp: new Date().toISOString(),
      }));
    }
    
    toast({
      title: "Warning Acknowledged",
      description: "You have returned to fullscreen. Any additional exits will terminate your exam.",
      variant: "default",
    });
  };

  const handleWarningCountdownComplete = () => {
    console.log("Warning countdown complete - forcing fullscreen re-entry");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* ── Session Restored Banner ───────────────────────── */}
      <AnimatePresence>
        {wasRestored && (
          <motion.div
            initial={{ opacity: 0, y: -40, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -40, height: 0 }}
            className="w-full px-4 py-2.5 flex items-center justify-center gap-3 text-sm font-medium bg-secondary/10 text-secondary border-b border-secondary/20"
          >
            <Timer className="h-4 w-4" />
            <span>🔄 Session restored — timer resumed with 30s grace period</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Offline/Online Banner ─────────────────────────── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={isOnline ? "online-banner" : "offline-banner"}
          initial={{ opacity: 0, y: -40, height: 0 }}
          animate={{ opacity: 1, y: 0, height: "auto" }}
          exit={{ opacity: 0, y: -40, height: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className={`w-full px-4 py-2.5 flex items-center justify-center gap-3 text-sm font-medium ${
            isOnline
              ? "bg-success/10 text-success border-b border-success/20"
              : "bg-destructive/10 text-destructive border-b border-destructive/20"
          }`}
        >
          {isOnline ? (
            <>
              <Wifi className="h-4 w-4" />
              {isSyncing ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  <span>Back online — syncing {pendingSync} answer{pendingSync !== 1 ? "s" : ""}…</span>
                </>
              ) : pendingSync > 0 ? (
                <span>🟢 Online — {pendingSync} answer{pendingSync !== 1 ? "s" : ""} pending sync</span>
              ) : (
                <span>🟢 Connected — all answers synced ✓</span>
              )}
            </>
          ) : (
            <>
              <WifiOff className="h-4 w-4 animate-pulse" />
              <span>🔴 You are offline. Answers are being saved locally. Timer continues.</span>
              <Database className="h-3.5 w-3.5 ml-1" />
              {pendingSync > 0 && (
                <span className="ml-2 px-2 py-0.5 rounded-full bg-destructive/20 text-xs">
                  ⏳ {pendingSync} pending sync
                </span>
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="flex-1 flex">
        {/* Left Sidebar */}
        <aside className="hidden lg:flex flex-col w-[300px] border-r border-border bg-card shrink-0 sticky top-0 h-screen">
          {/* Exam Title */}
          <div className="p-5 border-b border-border">
            <div className="flex items-center gap-2 mb-1">
              <Shield className="h-5 w-5 text-primary" />
              <span className="font-bold text-foreground text-sm">ExamShield</span>
            </div>
            <h2 className="font-semibold text-foreground text-sm truncate">
              {currentExam.title}
            </h2>
          </div>

          {/* Timer */}
          <div className="p-5 border-b border-border text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <Clock className={`h-4 w-4 ${timerColor}`} />
              <span className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Time Remaining</span>
            </div>
            <div className={`text-4xl font-bold font-mono ${timerColor} ${minutes < 5 ? "animate-pulse" : ""}`}>
              {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
            </div>
            {/* Timer persistence indicator */}
            <p className="text-[10px] text-muted-foreground mt-1">
              {isOnline ? "Timer synced" : "Timer continues offline"}
            </p>
            
            {/* Fullscreen status indicator */}
            <div className="mt-3">
              <FullscreenStatusIndicator
                isActive={isFullscreenActive}
                exitAttempts={exitAttempts}
              />
            </div>
          </div>

          {/* Webcam Preview */}
          <div className="px-5 pb-4 border-b border-border">
            <div className="relative rounded-lg overflow-hidden bg-muted aspect-video">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute top-2 right-2 flex items-center gap-1">
                <span className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded-full ${
                  isCameraOn ? "bg-success/90 text-white" : "bg-destructive/90 text-white"
                }`}>
                  {isCameraOn ? <Camera className="h-2.5 w-2.5" /> : <CameraOff className="h-2.5 w-2.5" />}
                </span>
                <span className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded-full ${
                  isMicOn ? "bg-success/90 text-white" : "bg-destructive/90 text-white"
                }`}>
                  {isMicOn ? <Mic className="h-2.5 w-2.5" /> : <MicOff className="h-2.5 w-2.5" />}
                </span>
              </div>
              {!isCameraOn && permissionStatus !== "stopped" && (
                <div className="absolute inset-0 flex items-center justify-center bg-destructive/5">
                  <CameraOff className="h-6 w-6 text-destructive/50" />
                </div>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground text-center mt-1.5">
              {isCameraOn ? "🔴 Proctoring active" : "⚠️ Camera off — flagged"}
            </p>
          </div>

          {/* Question Palette */}
          <div className="flex-1 overflow-y-auto p-5">
            <h3 className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-3">
              Question Palette
            </h3>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, i) => {
                const isAnswered = q.id in answers;
                const isCurrent = i === currentQuestionIndex;
                const isFlagged = flaggedQuestions.includes(q.id);

                return (
                  <button
                    key={q.id}
                    onClick={() => dispatch(goToQuestion(i))}
                    className={`h-10 w-10 rounded-lg flex items-center justify-center text-xs font-medium transition-all duration-200
                      ${isCurrent
                        ? "bg-secondary text-secondary-foreground ring-2 ring-secondary/50 scale-110"
                        : isAnswered
                          ? "bg-primary/15 text-primary border border-primary/20"
                          : isFlagged
                            ? "bg-accent/15 text-accent border border-accent/30"
                            : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="mt-4 space-y-1.5 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-primary/15 border border-primary/20" />
                <span>Answered ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-muted" />
                <span>Unanswered ({questions.length - answeredCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-accent/15 border border-accent/30" />
                <span>Flagged ({flaggedQuestions.length})</span>
              </div>
            </div>
          </div>

          {/* Save Status + Pending Sync */}
          <div className="p-4 border-t border-border">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm">
                {isOnline ? (
                  isSyncing ? (
                    <div className="flex items-center gap-1.5 text-accent">
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span className="font-medium">Syncing…</span>
                    </div>
                  ) : pendingSync > 0 ? (
                    <div className="flex items-center gap-1.5 text-accent">
                      <Save className="h-4 w-4" />
                      <span className="font-medium">{pendingSync} pending</span>
                    </div>
                  ) : (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex items-center gap-1.5 text-success"
                    >
                      <CheckCircle className="h-4 w-4" />
                      <span className="font-medium">✓ Sent</span>
                    </motion.div>
                  )
                ) : (
                  <div className="flex items-center gap-1.5 text-destructive">
                    <WifiOff className="h-4 w-4" />
                    <span className="font-medium">⏳ Saved locally</span>
                  </div>
                )}
              </div>

              {/* Pending sync counter */}
              {pendingSync > 0 && (
                <motion.span
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="text-xs px-2 py-0.5 rounded-full bg-accent/10 text-accent font-medium"
                >
                  {pendingSync} pending
                </motion.span>
              )}
            </div>

            <Button
              onClick={() => setShowSubmitConfirm(true)}
              className="w-full gradient-primary text-primary-foreground border-0"
              disabled={answeredCount === 0 || !isOnline}
            >
              <Send className="h-4 w-4 mr-2" />
              {isOnline ? "Submit Exam" : "Submit (requires connection)"}
            </Button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-h-screen">
          {/* Mobile Top Bar */}
          <div className="lg:hidden sticky top-0 z-20 bg-card border-b border-border px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
            </div>
            <div className="flex items-center gap-3">
              {/* Mobile sync status */}
              {isOnline ? (
                pendingSync > 0 ? (
                  <span className="text-xs text-accent flex items-center gap-1">
                    <Save className="h-3 w-3" /> {pendingSync}
                  </span>
                ) : (
                  <span className="text-xs text-success flex items-center gap-1">
                    <CheckCircle className="h-3 w-3" /> ✓
                  </span>
                )
              ) : (
                <span className="text-xs text-destructive flex items-center gap-1">
                  <WifiOff className="h-3 w-3" /> Offline
                </span>
              )}
              <div className={`font-mono font-bold ${timerColor}`}>
                {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="h-1.5 bg-muted">
            <motion.div
              className="h-full gradient-primary"
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>

          {/* Question Area */}
          <div className="flex-1 max-w-3xl mx-auto w-full p-6 lg:p-10">
            {/* Question Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-muted-foreground">
                  Question {currentQuestionIndex + 1} of {questions.length}
                </span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                  currentQuestion.difficulty === "easy" ? "bg-success/10 text-success" :
                  currentQuestion.difficulty === "medium" ? "bg-accent/10 text-accent" :
                  "bg-destructive/10 text-destructive"
                }`}>
                  {currentQuestion.difficulty}
                </span>
                <span className="text-xs text-muted-foreground">{currentQuestion.points} pts</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => dispatch(toggleFlag(currentQuestion.id))}
                className={flaggedQuestions.includes(currentQuestion.id) ? "text-accent" : "text-muted-foreground"}
              >
                <Flag className={`h-4 w-4 mr-1 ${flaggedQuestions.includes(currentQuestion.id) ? "fill-accent" : ""}`} />
                {flaggedQuestions.includes(currentQuestion.id) ? "Flagged" : "Flag"}
              </Button>
            </div>

            {/* Question Content */}
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={currentQuestionIndex}
                custom={direction}
                variants={questionSlide}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.3, ease: "easeInOut" }}
              >
                <div className="card-premium p-6 rounded-2xl mb-8">
                  <p className="text-lg font-medium text-foreground leading-relaxed">
                    {currentQuestion.text}
                  </p>
                </div>

                {/* Answer Area */}
                <div className="space-y-3">
                  {currentQuestion.type === "mcq" || currentQuestion.type === "true-false" ? (
                    currentQuestion.options?.map((option, i) => {
                      const isSelected = answers[currentQuestion.id] === i;
                      return (
                        <motion.button
                          key={i}
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.99 }}
                          onClick={() => handleSelectAnswer(i)}
                          className={`w-full text-left p-4 rounded-xl border-2 transition-all duration-200 flex items-center gap-3 ${
                            isSelected
                              ? "border-primary bg-primary/5 shadow-sm"
                              : "border-border hover:border-primary/30 bg-card"
                          }`}
                        >
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium shrink-0 transition-colors ${
                            isSelected
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground"
                          }`}>
                            {isSelected ? (
                              <CheckCircle className="h-4 w-4" />
                            ) : (
                              String.fromCharCode(65 + i)
                            )}
                          </div>
                          <span className={`text-sm ${isSelected ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                            {option}
                          </span>
                        </motion.button>
                      );
                    })
                  ) : (
                    <Textarea
                      placeholder="Type your answer here..."
                      className="min-h-[200px] text-base"
                      value={(answers[currentQuestion.id] as string) || ""}
                      onChange={(e) => handleSelectAnswer(e.target.value)}
                    />
                  )}
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Navigation */}
            <div className="flex items-center justify-between mt-8">
              <Button
                variant="outline"
                onClick={() => dispatch(prevQuestion())}
                disabled={currentQuestionIndex === 0}
                className="gap-2"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>

              <span className="hidden sm:block text-xs text-muted-foreground">
                Alt+P / Alt+N for navigation
              </span>

              {currentQuestionIndex === questions.length - 1 ? (
                <Button
                  onClick={() => setShowSubmitConfirm(true)}
                  className="gradient-primary text-primary-foreground border-0 gap-2"
                  disabled={!isOnline}
                >
                  <Send className="h-4 w-4" />
                  {isOnline ? "Submit" : "Offline"}
                </Button>
              ) : (
                <Button
                  onClick={() => dispatch(nextQuestion())}
                  className="gradient-primary text-primary-foreground border-0 gap-2"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          {/* Mobile Bottom Bar */}
          <div className="lg:hidden sticky bottom-0 bg-card border-t border-border px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs">
              {isOnline ? (
                pendingSync > 0 ? (
                  <span className="text-accent flex items-center gap-1">
                    <Save className="h-3 w-3" /> {pendingSync} pending
                  </span>
                ) : (
                  <span className="text-success flex items-center gap-1">
                    <CheckCircle className="h-3 w-3" /> ✓ Sent
                  </span>
                )
              ) : (
                <span className="text-destructive flex items-center gap-1">
                  <WifiOff className="h-3 w-3" /> ⏳ Saved locally
                </span>
              )}
            </div>
            <span className="text-xs text-muted-foreground">
              {answeredCount}/{questions.length} answered
            </span>
            <Button
              size="sm"
              onClick={() => setShowSubmitConfirm(true)}
              className="gradient-primary text-primary-foreground border-0"
              disabled={answeredCount === 0 || !isOnline}
            >
              {isOnline ? "Submit" : "Offline"}
            </Button>
          </div>
        </div>
      </div>

      {/* Submit Confirmation Modal */}
      <AnimatePresence>
        {showSubmitConfirm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-foreground/40 backdrop-blur-sm z-50"
              onClick={() => setShowSubmitConfirm(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md z-50"
            >
              <div className="card-premium p-6 rounded-2xl mx-4">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
                    <AlertTriangle className="h-5 w-5 text-accent" />
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground">Submit Exam?</h3>
                    <p className="text-sm text-muted-foreground">This action cannot be undone.</p>
                  </div>
                </div>

                {!isOnline && (
                  <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 mb-4 text-sm text-destructive flex items-center gap-2">
                    <WifiOff className="h-4 w-4 shrink-0" />
                    <span>You must be online to submit. Answers are saved locally.</span>
                  </div>
                )}

                <div className="p-3 rounded-lg bg-muted mb-4 text-sm">
                  <div className="flex justify-between mb-1">
                    <span className="text-muted-foreground">Answered</span>
                    <span className="font-medium text-foreground">{answeredCount}/{questions.length}</span>
                  </div>
                  <div className="flex justify-between mb-1">
                    <span className="text-muted-foreground">Flagged</span>
                    <span className="font-medium text-foreground">{flaggedQuestions.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Unanswered</span>
                    <span className="font-medium text-destructive">{questions.length - answeredCount}</span>
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => setShowSubmitConfirm(false)}
                  >
                    Review Answers
                  </Button>
                  <Button
                    className="flex-1 gradient-primary text-primary-foreground border-0"
                    onClick={() => {
                      setShowSubmitConfirm(false);
                      handleSubmit();
                      stopMedia();
                      dispatch(clearVerification());
                      // Navigate to exam complete page immediately after submission
                      setTimeout(() => navigate(`/exam/${id}/complete`), 500);
                    }}
                    disabled={!isOnline}
                  >
                    Submit Now
                  </Button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      
      {/* ── Fullscreen Confirmation Modal ─────────────── */}
      <FullscreenConfirmModal
        isOpen={showFullscreenConfirm}
        examTitle={currentExam?.title || "Exam"}
        onConfirm={handleFullscreenConfirm}
        onCancel={handleFullscreenCancel}
        onFullscreenEntered={handleFullscreenEntered}
        onFullscreenError={handleFullscreenError}
      />
      
      {/* ── Fullscreen Exit Warning Modal ────────────── */}
      <FullscreenExitWarningModal
        isOpen={showFullscreenWarning}
        onReturnToFullscreen={handleReturnToFullscreen}
        onCountdownComplete={handleWarningCountdownComplete}
        countdownDuration={10}
      />
    </div>
  );
};

export default TakeExam;
