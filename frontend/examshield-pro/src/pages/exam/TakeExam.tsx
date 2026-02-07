import { useEffect, useCallback, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useParams } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/hooks/useAppDispatch";
import {
  startExam, selectAnswer, setSaveStatus, toggleFlag,
  goToQuestion, nextQuestion, prevQuestion, tick, submitExam,
} from "@/store/slices/examSlice";
import { addExamAttempt, addAuditEvent } from "@/store/slices/dataSlice";
import { exams, questions as allQuestions } from "@/data/mockData";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Shield, Clock, Flag, ChevronLeft, ChevronRight,
  CheckCircle, WifiOff, Save, Send, AlertTriangle,
} from "lucide-react";
import { questionSlide } from "@/lib/animations";

const TakeExam = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const {
    currentExam, questions, currentQuestionIndex, answers,
    flaggedQuestions, timeRemaining, examStatus, saveStatus, direction,
  } = useAppSelector((s) => s.exam);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const { user } = useAppSelector((s) => s.auth);

  // Initialize exam
  useEffect(() => {
    if (examStatus === "idle" && id) {
      const exam = exams.find((e) => e.id === id);
      const examQuestions = allQuestions.filter((q) => q.examId === id);
      if (exam && examQuestions.length > 0) {
        dispatch(startExam({ exam, questions: examQuestions }));
      }
    }
  }, [id, examStatus, dispatch]);

  // Timer
  useEffect(() => {
    if (examStatus !== "in-progress") return;
    const interval = setInterval(() => dispatch(tick()), 1000);
    return () => clearInterval(interval);
  }, [examStatus, dispatch]);

  // Simulate save status
  useEffect(() => {
    if (saveStatus === "saving") {
      const timeout = setTimeout(() => dispatch(setSaveStatus("saved")), 800);
      return () => clearTimeout(timeout);
    }
  }, [saveStatus, dispatch]);

  // Redirect on submit
  useEffect(() => {
    if (examStatus === "submitted") {
      navigate(`/exam/${id}/complete`);
    }
  }, [examStatus, navigate, id]);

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

  if (!currentExam || questions.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading exam...</p>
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

  const handleSelectAnswer = (answer: string | number) => {
    dispatch(selectAnswer({ questionId: currentQuestion.id, answer }));
  };

  const handleSubmit = () => {
    // Save the actual attempt to the data store so instructors can see responses
    if (currentExam && user) {
      const totalPoints = questions.reduce((sum, q) => sum + q.points, 0);
      let earnedPoints = 0;
      questions.forEach((q) => {
        const ans = answers[q.id];
        if (ans !== undefined) {
          if ((q.type === "mcq" || q.type === "true-false") && ans === q.correctAnswer) {
            earnedPoints += q.points;
          } else if (q.type === "essay" || q.type === "others") {
            // Give partial credit for essay/others based on answer length
            const ansStr = typeof ans === "string" ? ans : "";
            earnedPoints += ansStr.length > 50 ? q.points : Math.round(q.points * 0.6);
          }
        }
      });

      const attemptId = crypto.randomUUID();
      const now = new Date().toISOString();

      dispatch(addExamAttempt({
        id: attemptId,
        examId: currentExam.id,
        studentId: user.id,
        score: earnedPoints,
        totalScore: totalPoints,
        submittedAt: now,
        answers,
        blockchainHash: `0x${Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join("")}`,
        txHash: `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join("")}`,
      }));

      // Add audit events for the attempt
      dispatch(addAuditEvent({
        id: crypto.randomUUID(),
        attemptId,
        studentId: user.id,
        type: "start",
        timestamp: new Date(Date.now() - currentExam.duration * 60000).toISOString(),
        details: "Exam session started",
        hash: `0x${Array.from({ length: 20 }, () => Math.floor(Math.random() * 16).toString(16)).join("")}...`,
      }));
      dispatch(addAuditEvent({
        id: crypto.randomUUID(),
        attemptId,
        studentId: user.id,
        type: "submit",
        timestamp: now,
        details: `Exam submitted — ${Object.keys(answers).length}/${questions.length} questions answered`,
        hash: `0x${Array.from({ length: 20 }, () => Math.floor(Math.random() * 16).toString(16)).join("")}...`,
      }));
    }

    dispatch(submitExam());
  };

  return (
    <div className="min-h-screen flex bg-background">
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
          <p className="text-xs text-muted-foreground font-mono">{currentExam.courseCode}</p>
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

        {/* Save Status */}
        <div className="p-4 border-t border-border">
          <div className="flex items-center gap-2 mb-3 text-sm">
            {saveStatus === "saved" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-1.5 text-success"
              >
                <CheckCircle className="h-4 w-4" />
                <span className="font-medium">All Saved ✓</span>
              </motion.div>
            )}
            {saveStatus === "saving" && (
              <div className="flex items-center gap-1.5 text-accent">
                <Save className="h-4 w-4 animate-pulse" />
                <span className="font-medium">Saving...</span>
              </div>
            )}
            {saveStatus === "offline" && (
              <div className="flex items-center gap-1.5 text-destructive">
                <WifiOff className="h-4 w-4" />
                <span className="font-medium">Offline — Buffered</span>
              </div>
            )}
          </div>

          <Button
            onClick={() => setShowSubmitConfirm(true)}
            className="w-full gradient-primary text-primary-foreground border-0"
            disabled={answeredCount === 0}
          >
            <Send className="h-4 w-4 mr-2" />
            Submit Exam
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Mobile Top Bar */}
        <div className="lg:hidden sticky top-0 z-20 bg-card border-b border-border px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <span className="font-bold text-sm text-foreground">{currentExam.courseCode}</span>
          </div>
          <div className={`font-mono font-bold ${timerColor}`}>
            {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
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
              >
                <Send className="h-4 w-4" />
                Submit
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
            {saveStatus === "saved" && (
              <span className="text-success flex items-center gap-1">
                <CheckCircle className="h-3 w-3" /> Saved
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
            disabled={answeredCount === 0}
          >
            Submit
          </Button>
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
                    onClick={handleSubmit}
                  >
                    Submit Now
                  </Button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TakeExam;
