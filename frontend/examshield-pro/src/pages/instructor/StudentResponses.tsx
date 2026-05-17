import { useState, useMemo, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Users, FileText, ChevronRight, CheckCircle, XCircle,
  ArrowLeft, BookOpen, MessageSquare, Search, Filter, X,
  Save, PenLine, AlertCircle, Loader2, Sparkles, Check,
} from "lucide-react";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";
import * as api from "@/lib/api";

interface StudentWithAttempts {
  studentId: string;
  student: { id: string; firstName: string; lastName: string; email: string };
  attempts: Array<{
    attemptId: string;
    examId: string;
    status: string;
    score: number | null;
    maxScore: number | null;
    percentage: number | null;
    submittedAt: string | null;
  }>;
}

const StudentResponses = () => {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const [exams, setExams] = useState<api.ApiExam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [studentsWithAttempts, setStudentsWithAttempts] = useState<StudentWithAttempts[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);
  const [attemptResult, setAttemptResult] = useState<api.AttemptResult | null>(null);
  const [manualScores, setManualScores] = useState<Record<string, number>>({});
  const [manualFeedback, setManualFeedback] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [loadingExams, setLoadingExams] = useState(true);
  const [loadingResult, setLoadingResult] = useState(false);
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterExamId, setFilterExamId] = useState<string>("all");

  // AI grading state. aiSuggestions is keyed by answerId.
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, api.AIGradeSuggestion | null>>({});
  const [aiBusyAnswer, setAiBusyAnswer] = useState<Record<string, boolean>>({});
  const [aiBulkBusy, setAiBulkBusy] = useState(false);

  const fetchExams = useCallback(async () => {
    if (!accessToken) {
      setLoadingExams(false);
      return;
    }
    setLoadingExams(true);
    try {
      const list = await api.listExams(accessToken);
      setExams(Array.isArray(list) ? list : []);
    } catch (e) {
      toast({ title: "Failed to load exams", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setLoadingExams(false);
    }
  }, [accessToken]);

  const fetchStudents = useCallback(async () => {
    if (!accessToken || !selectedExamId) return;
    setLoading(true);
    try {
      const scores = await api.getExamScores(accessToken, selectedExamId);
      const studentMap = new Map<string, StudentWithAttempts>();
      for (const score of scores) {
        if (!studentMap.has(score.studentId)) {
          studentMap.set(score.studentId, {
            studentId: score.studentId,
            student: score.student,
            attempts: [],
          });
        }
        const student = studentMap.get(score.studentId)!;
        student.attempts.push({
          attemptId: score.attemptId,
          examId: selectedExamId,
          status: score.status,
          score: score.score,
          maxScore: score.maxScore,
          percentage: score.percentage,
          submittedAt: score.submittedAt,
        });
      }
      setStudentsWithAttempts(Array.from(studentMap.values()));
    } catch (e) {
      toast({ title: "Failed to load students", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [accessToken, selectedExamId]);

  const fetchAttemptResult = useCallback(async () => {
    if (!accessToken || !selectedAttemptId) return;
    setLoadingResult(true);
    try {
      const result = await api.getAttemptResult(accessToken, selectedAttemptId);
      setAttemptResult(result);
      const scores: Record<string, number> = {};
      const feedback: Record<string, string> = {};
      for (const answer of result.answers) {
        if (answer.pointsAwarded != null) {
          scores[answer.id] = Number(answer.pointsAwarded);
        }
        if (answer.feedback) {
          feedback[answer.id] = answer.feedback;
        }
      }
      setManualScores(scores);
      setManualFeedback(feedback);

      // Hydrate any existing AI suggestions for essay/short_answer answers (latest per answer).
      const essayAnswerIds = result.answers
        .filter((a) => a.questionType === "essay" || a.questionType === "short_answer" || a.questionType === "code")
        .map((a) => a.id);
      if (essayAnswerIds.length > 0) {
        const next: Record<string, api.AIGradeSuggestion | null> = {};
        await Promise.all(essayAnswerIds.map(async (id) => {
          try {
            const list = await api.listAIGradeSuggestions(accessToken, id);
            next[id] = list[0] ?? null; // server returns newest-first
          } catch {
            next[id] = null;
          }
        }));
        setAiSuggestions(next);
      } else {
        setAiSuggestions({});
      }
    } catch (e) {
      toast({ title: "Failed to load attempt result", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setLoadingResult(false);
    }
  }, [accessToken, selectedAttemptId]);

  useEffect(() => {
    void fetchExams();
  }, [fetchExams]);

  useEffect(() => {
    if (selectedExamId) {
      void fetchStudents();
    } else {
      setStudentsWithAttempts([]);
    }
  }, [selectedExamId, fetchStudents]);

  useEffect(() => {
    if (selectedAttemptId) {
      void fetchAttemptResult();
    }
  }, [selectedAttemptId, fetchAttemptResult]);

  const filteredStudents = useMemo(() => {
    let result = studentsWithAttempts;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter((s) =>
        s.student.firstName.toLowerCase().includes(query) ||
        s.student.lastName.toLowerCase().includes(query) ||
        s.student.email.toLowerCase().includes(query)
      );
    }
    return result;
  }, [studentsWithAttempts, searchQuery]);

  const selectedStudent = studentsWithAttempts.find((s) => s.studentId === selectedStudentId);
  const selectedExam = exams.find((e) => e.id === selectedExamId);

  const handleSaveGrades = async () => {
    if (!accessToken || !attemptResult) return;
    setSaving(true);
    try {
      let savedCount = 0;
      let errors: string[] = [];

      for (const answer of attemptResult.answers) {
        const questionType = answer.questionType;
        const isEssay = questionType === "essay" || questionType === "short_answer";
        if (isEssay) {
          const score = manualScores[answer.id];
          const maxPoints = answer.points ? Number(answer.points) : 0;

          // Validate score
          if (score === undefined || score === null) {
            errors.push(`Question ${answer.questionText?.substring(0, 50)}... - Score required`);
            continue;
          }

          if (score < 0 || score > maxPoints) {
            errors.push(`Question ${answer.questionText?.substring(0, 50)}... - Score must be between 0 and ${maxPoints}`);
            continue;
          }

          const feedback = manualFeedback[answer.id] ?? "";
          try {
            await api.manualGradeAnswer(accessToken, answer.id, {
              pointsAwarded: score,
              feedback: feedback || undefined,
              isCorrect: score >= (maxPoints * 0.7),
            });
            savedCount++;
          } catch (err) {
            errors.push(`Failed to save ${answer.questionText?.substring(0, 30)}...`);
          }
        }
      }

      if (errors.length > 0) {
        toast({ 
          title: "Partial save", 
          description: `Saved ${savedCount} answers. Errors: ${errors.join(", ")}`, 
          variant: "destructive" 
        });
      } else {
        toast({ 
          title: "Grades saved ✓", 
          description: `Updated ${savedCount} answer${savedCount !== 1 ? "s" : ""}.` 
        });
      }
      void fetchAttemptResult();
    } catch (e) {
      toast({ title: "Failed to save grades", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAIGrade = async (answerId: string) => {
    if (!accessToken) return;
    setAiBusyAnswer((p) => ({ ...p, [answerId]: true }));
    try {
      const suggestion = await api.generateAIGradeForAnswer(accessToken, answerId);
      setAiSuggestions((p) => ({ ...p, [answerId]: suggestion }));
      toast({ title: "AI grade ready", description: `Suggested ${suggestion.suggestedPoints}/${suggestion.maxPoints} (confidence ${(Number(suggestion.confidence) || 0).toFixed(2)})` });
    } catch (e) {
      toast({ title: "AI grading failed", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setAiBusyAnswer((p) => ({ ...p, [answerId]: false }));
    }
  };

  const handleAcceptAIGrade = async (suggestion: api.AIGradeSuggestion) => {
    if (!accessToken) return;
    setAiBusyAnswer((p) => ({ ...p, [suggestion.answerId]: true }));
    try {
      // Honor any manual override the instructor has already typed in.
      const pointsOverride = manualScores[suggestion.answerId];
      const feedbackOverride = manualFeedback[suggestion.answerId];
      await api.acceptAIGrade(accessToken, suggestion.id, {
        pointsAwarded: pointsOverride !== undefined ? pointsOverride : Number(suggestion.suggestedPoints),
        feedback: feedbackOverride !== undefined ? feedbackOverride : suggestion.suggestedFeedback,
      });
      toast({ title: "Grade saved ✓", description: "AI suggestion accepted." });
      void fetchAttemptResult();
    } catch (e) {
      toast({ title: "Failed to accept AI grade", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setAiBusyAnswer((p) => ({ ...p, [suggestion.answerId]: false }));
    }
  };

  const handleBulkAIGrade = async () => {
    if (!accessToken || !selectedAttemptId) return;
    setAiBulkBusy(true);
    try {
      const res = await api.bulkAIGradeAttempt(accessToken, selectedAttemptId);
      const ok = res.results.filter((r) => r.status === "ok").length;
      const failed = res.results.length - ok;
      toast({
        title: "AI bulk grading complete",
        description: `${ok} graded${failed > 0 ? `, ${failed} failed` : ""}.`,
        variant: failed > 0 ? "destructive" : undefined,
      });
      // Reload to pick up the new suggestions per answer.
      void fetchAttemptResult();
    } catch (e) {
      toast({ title: "Bulk AI grading failed", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setAiBulkBusy(false);
    }
  };

  // Step 1: Select exam
  if (!selectedExamId) {
    return (
      <DashboardLayout>
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-5xl mx-auto">
          <motion.div variants={fadeInUp}>
            <h1 className="text-2xl font-bold text-foreground">Student Responses</h1>
            <p className="text-muted-foreground">Select an exam to view and grade student responses</p>
          </motion.div>

          {loadingExams ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : exams.length === 0 ? (
            <Card className="card-premium border-0">
              <CardContent className="p-12 text-center">
                <FileText className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                <p className="text-muted-foreground">No exams found</p>
              </CardContent>
            </Card>
          ) : (
            <motion.div variants={fadeInUp} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {exams.map((exam) => (
                <button
                  key={exam.id}
                  onClick={() => setSelectedExamId(exam.id)}
                  className="card-premium p-5 text-left hover:shadow-lg transition-all group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-medium text-foreground group-hover:text-primary transition-colors">
                      {exam.title}
                    </p>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </button>
              ))}
            </motion.div>
          )}
        </motion.div>
      </DashboardLayout>
    );
  }

  // Step 2: Select student
  if (!selectedStudentId) {
    return (
      <DashboardLayout>
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-5xl mx-auto">
          <motion.div variants={fadeInUp} className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSelectedExamId(null)}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground">{selectedExam?.title}</h1>
              <p className="text-muted-foreground">Select a student to view their responses</p>
            </div>
          </motion.div>

          <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </motion.div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredStudents.length === 0 ? (
            <motion.div variants={fadeInUp} className="text-center py-16">
              <Users className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">No students found</p>
            </motion.div>
          ) : (
            <motion.div variants={fadeInUp} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStudents.map((student) => {
                const bestAttempt = student.attempts
                  .filter((a) => a.percentage != null)
                  .sort((a, b) => (b.percentage || 0) - (a.percentage || 0))[0];
                return (
                  <button
                    key={student.studentId}
                    onClick={() => setSelectedStudentId(student.studentId)}
                    className="card-premium p-4 text-left hover:shadow-lg transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <span className="text-primary font-semibold">
                          {student.student.firstName[0]}{student.student.lastName[0]}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground group-hover:text-primary transition-colors truncate">
                          {student.student.firstName} {student.student.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">{student.student.email}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                    </div>
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                      <Badge variant="outline" className="text-xs">
                        {student.attempts.length} attempt{student.attempts.length !== 1 ? "s" : ""}
                      </Badge>
                      {bestAttempt && bestAttempt.percentage != null && (
                        <span className={`text-xs font-medium ${Number(bestAttempt.percentage) >= 70 ? "text-success" : "text-destructive"}`}>
                          Best: {Number(bestAttempt.percentage).toFixed(0)}%
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </motion.div>
          )}
        </motion.div>
      </DashboardLayout>
    );
  }

  // Step 3: Select attempt
  if (!selectedAttemptId) {
    const studentAttempts = selectedStudent?.attempts || [];
    return (
      <DashboardLayout>
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-4xl mx-auto">
          <motion.div variants={fadeInUp} className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSelectedStudentId(null)}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                {selectedStudent?.student.firstName} {selectedStudent?.student.lastName}'s Attempts
              </h1>
              <p className="text-muted-foreground">{studentAttempts.length} attempt{studentAttempts.length !== 1 ? "s" : ""}</p>
            </div>
          </motion.div>

          {studentAttempts.length === 0 ? (
            <motion.div variants={fadeInUp} className="text-center py-16">
              <BookOpen className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">No attempts found</p>
            </motion.div>
          ) : (
            <motion.div variants={fadeInUp} className="grid sm:grid-cols-2 gap-4">
              {studentAttempts.map((attempt) => {
                const percentage = attempt.percentage != null ? Number(attempt.percentage) : NaN;
                return (
                  <button
                    key={attempt.attemptId}
                    onClick={() => setSelectedAttemptId(attempt.attemptId)}
                    className="card-premium p-5 text-left hover:shadow-lg transition-all group"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-medium text-foreground group-hover:text-primary transition-colors">
                        Attempt #{attempt.attemptId.slice(0, 8)}
                      </p>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className={`text-xs ${percentage >= 70 ? "border-success/30 text-success" : "border-destructive/30 text-destructive"}`}>
                        {attempt.score != null && attempt.maxScore != null
                          ? `${attempt.score}/${attempt.maxScore} ${!isNaN(percentage) ? `(${percentage.toFixed(0)}%)` : "(-)"}`
                          : attempt.status}
                      </Badge>
                      {attempt.submittedAt && (
                        <span className="text-xs text-muted-foreground">
                          {new Date(attempt.submittedAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </motion.div>
          )}
        </motion.div>
      </DashboardLayout>
    );
  }

  // Step 4: Show responses with manual grading
  if (loadingResult) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </DashboardLayout>
    );
  }

  if (!attemptResult) {
    return (
      <DashboardLayout>
        <Card className="card-premium border-0">
          <CardContent className="p-12 text-center">
            <AlertCircle className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground">Failed to load attempt result</p>
            <Button variant="outline" className="mt-4" onClick={() => setSelectedAttemptId(null)}>
              Go Back
            </Button>
          </CardContent>
        </Card>
      </DashboardLayout>
    );
  }

  const percentage = attemptResult.percentage != null ? Number(attemptResult.percentage) : NaN;
  
  // Deduplicate answers: keep only the latest answer per questionId (in case multiple versions exist)
  const deduplicatedAnswers = useMemo(() => {
    const answerMap = new Map<string, typeof attemptResult.answers[0]>();
    for (const answer of attemptResult.answers) {
      const existing = answerMap.get(answer.questionId);
      // Keep the one that appears later (most recent)
      if (!existing) {
        answerMap.set(answer.questionId, answer);
      }
    }
    return Array.from(answerMap.values());
  }, [attemptResult.answers]);
  
  const essayAnswers = deduplicatedAnswers.filter((a) => a.questionType === "essay" || a.questionType === "short_answer");
  const needsManualGrading = essayAnswers.some((a) => a.pointsAwarded == null);

  return (
    <DashboardLayout>
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-4xl mx-auto">
        <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSelectedAttemptId(null)}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground">{attemptResult.exam.title}</h1>
              <p className="text-muted-foreground">
                {attemptResult.student.firstName} {attemptResult.student.lastName} • {attemptResult.serverSubmitTime ? new Date(attemptResult.serverSubmitTime).toLocaleString() : "Not submitted"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge className={`text-sm px-3 py-1 ${attemptResult.status === "graded" ? "bg-success/10 text-success border-success/30" : "bg-accent/10 text-accent border-accent/30"}`} variant="outline">
              {attemptResult.status === "graded" ? "✓ Graded" : "⏳ Needs Review"}
            </Badge>
            <Badge className={`text-sm px-3 py-1 ${percentage >= 70 ? "bg-success/10 text-success border-success/30" : "bg-destructive/10 text-destructive border-destructive/30"}`} variant="outline">
              Score: {attemptResult.score || 0}/{attemptResult.maxScore || 0} {!isNaN(percentage) ? `(${percentage.toFixed(0)}%)` : "(-)"}
            </Badge>
          </div>
        </motion.div>

        {needsManualGrading && (
          <motion.div variants={fadeInUp} className="flex items-center gap-3 px-4 py-3 rounded-xl border border-accent/30 bg-accent/5">
            <AlertCircle className="h-5 w-5 text-accent shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-foreground">Manual grading required</p>
              <p className="text-xs text-muted-foreground">
                {essayAnswers.filter((a) => a.pointsAwarded == null).length} essay/text question{essayAnswers.filter((a) => a.pointsAwarded == null).length !== 1 ? "s" : ""} need{essayAnswers.filter((a) => a.pointsAwarded == null).length === 1 ? "s" : ""} instructor scoring.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={aiBulkBusy}
              onClick={handleBulkAIGrade}
              className="border-accent/40 text-accent hover:bg-accent/10"
            >
              {aiBulkBusy ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> AI grading…</>
              ) : (
                <><Sparkles className="h-4 w-4 mr-2" /> AI grade all</>
              )}
            </Button>
          </motion.div>
        )}

        <motion.div variants={fadeInUp} className="space-y-4">
          {deduplicatedAnswers.map((answer, i) => {
            const questionType = answer.questionType || "unknown";
            const isObjective = questionType === "multiple_choice" || questionType === "true_false";
            const isEssay = questionType === "essay" || questionType === "short_answer";
            const isCorrect = answer.isCorrect;
            const pointsAwarded = answer.pointsAwarded ?? 0;
            const maxPoints = answer.points ? Number(answer.points) : 0;

            return (
              <Card key={answer.id} className="card-premium border-0">
                <CardContent className="p-5">
                  <div className="flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-sm font-bold ${isCorrect === true ? "bg-success/10 text-success" :
                        isCorrect === false ? "bg-destructive/10 text-destructive" :
                          "bg-muted text-muted-foreground"
                      }`}>
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <Badge variant="outline" className="text-xs capitalize">{questionType.replace("_", " ")}</Badge>
                        <span className="text-xs text-muted-foreground">{maxPoints} pts</span>
                        {isObjective && (
                          <Badge variant="outline" className="text-xs bg-secondary/10 text-secondary border-secondary/30">
                            Auto-graded
                          </Badge>
                        )}
                        {isEssay && (
                          <Badge variant="outline" className="text-xs bg-accent/10 text-accent border-accent/30">
                            Manual
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-foreground mb-3">{answer.questionText || "Question text not available"}</p>

                      {/* Objective answers */}
                      {isObjective && (answer.answerData != null || answer.answerText != null) && (
                        <div className="p-3 rounded-lg bg-muted/50 border border-border mb-3">
                          <p className="text-xs text-muted-foreground mb-1">Student Answer</p>
                          <p className="text-sm text-foreground">
                            {answer.answerData != null
                              ? (typeof answer.answerData === "object" && answer.answerData !== null
                                ? JSON.stringify(answer.answerData)
                                : String(answer.answerData))
                              : (answer.answerText || "No answer")}
                          </p>
                          {answer.isCorrect !== null && (
                            <div className="mt-2 flex items-center gap-2">
                              {answer.isCorrect ? (
                                <CheckCircle className="h-4 w-4 text-success" />
                              ) : (
                                <XCircle className="h-4 w-4 text-destructive" />
                              )}
                              <span className={`text-xs ${answer.isCorrect ? "text-success" : "text-destructive"}`}>
                                {answer.isCorrect ? "Correct" : "Incorrect"} • {pointsAwarded}/{maxPoints} points
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Essay answers */}
                      {isEssay && (
                        <div className="space-y-4">
                          <div className="p-4 rounded-lg bg-muted/50 border border-border">
                            <div className="flex items-center gap-2 mb-3">
                              <MessageSquare className="h-4 w-4 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Student Response</span>
                            </div>
                            <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed max-h-96 overflow-y-auto">
                              {answer.answerText || (answer.answerData ? JSON.stringify(answer.answerData) : "No response submitted")}
                            </p>
                          </div>
                          
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-2">
                              <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Score</label>
                              <div className="flex items-center gap-2 p-3 rounded-lg border border-accent/20 bg-accent/5">
                                <PenLine className="h-4 w-4 text-accent shrink-0" />
                                <Input
                                  type="number"
                                  min={0}
                                  max={maxPoints}
                                  value={manualScores[answer.id] ?? pointsAwarded}
                                  onChange={(e) => {
                                    const val = Number(e.target.value) || 0;
                                    setManualScores((prev) => ({
                                      ...prev,
                                      [answer.id]: Math.min(maxPoints, Math.max(0, val)),
                                    }));
                                  }}
                                  placeholder="0"
                                  className="flex-1 h-8 text-center text-sm font-medium"
                                />
                                <span className="text-sm font-medium text-muted-foreground shrink-0">/ {maxPoints}</span>
                              </div>
                            </div>
                            
                            <div className="space-y-2">
                              <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Progress</label>
                              <div className="p-3 rounded-lg border border-border bg-muted/30 flex items-center">
                                <div className="flex-1">
                                  <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                                    <div 
                                      className="h-full bg-gradient-to-r from-primary via-blue-500 to-primary transition-all duration-300" 
                                      style={{ width: `${Math.min(100, ((manualScores[answer.id] ?? pointsAwarded) / maxPoints) * 100)}%` }}
                                    />
                                  </div>
                                </div>
                                <span className="text-xs font-medium text-muted-foreground ml-2">
                                  {Math.round(((manualScores[answer.id] ?? pointsAwarded) / maxPoints) * 100)}%
                                </span>
                              </div>
                            </div>
                          </div>
                          
                          <div className="space-y-2">
                            <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Feedback (optional)</label>
                            <Textarea
                              value={manualFeedback[answer.id] ?? answer.feedback ?? ""}
                              onChange={(e) => setManualFeedback((prev) => ({
                                ...prev,
                                [answer.id]: e.target.value,
                              }))}
                              placeholder="Provide constructive feedback for the student..."
                              className="min-h-[100px] text-sm resize-none focus:ring-accent"
                            />
                          </div>

                          {/* AI grading panel */}
                          {(() => {
                            const suggestion = aiSuggestions[answer.id] ?? null;
                            const busy = !!aiBusyAnswer[answer.id];
                            return (
                              <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <Sparkles className="h-4 w-4 text-primary" />
                                    <span className="text-xs font-medium uppercase tracking-wide text-primary">AI grade suggestion</span>
                                    {suggestion?.confidence != null && (
                                      <Badge variant="outline" className="text-[10px]">
                                        confidence {Number(suggestion.confidence).toFixed(2)}
                                      </Badge>
                                    )}
                                  </div>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() => handleGenerateAIGrade(answer.id)}
                                    className="h-7"
                                  >
                                    {busy ? (
                                      <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Grading…</>
                                    ) : suggestion ? (
                                      <><Sparkles className="h-3.5 w-3.5 mr-1.5" /> Regenerate</>
                                    ) : (
                                      <><Sparkles className="h-3.5 w-3.5 mr-1.5" /> Generate AI grade</>
                                    )}
                                  </Button>
                                </div>

                                {suggestion?.errorMessage && (
                                  <p className="text-xs text-destructive">AI grading error: {suggestion.errorMessage}</p>
                                )}

                                {suggestion && !suggestion.errorMessage && (
                                  <>
                                    <div className="flex flex-wrap items-center gap-3 text-sm">
                                      <span className="font-medium text-foreground">
                                        Suggested: {Number(suggestion.suggestedPoints)} / {Number(suggestion.maxPoints)}
                                      </span>
                                      {suggestion.acceptedAt && (
                                        <Badge variant="outline" className="text-[10px] text-success border-success/30">
                                          Accepted {new Date(suggestion.acceptedAt).toLocaleString()}
                                        </Badge>
                                      )}
                                    </div>

                                    {Array.isArray(suggestion.perCriterionScores) && suggestion.perCriterionScores.length > 0 && (
                                      <div className="space-y-2">
                                        {suggestion.perCriterionScores.map((c, idx) => (
                                          <div key={idx} className="rounded border border-border bg-background/50 px-3 py-2">
                                            <div className="flex items-center justify-between gap-2 mb-1">
                                              <span className="text-xs font-medium text-foreground">{c.criterion}</span>
                                              <span className="text-xs text-muted-foreground">
                                                {Number(c.points)} / {Number(c.maxPoints)}
                                              </span>
                                            </div>
                                            {c.reasoning && (
                                              <p className="text-xs text-muted-foreground leading-snug">{c.reasoning}</p>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    {suggestion.suggestedFeedback && (
                                      <div className="rounded border border-border bg-background/50 px-3 py-2">
                                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Suggested feedback</p>
                                        <p className="text-xs text-foreground whitespace-pre-wrap leading-relaxed">{suggestion.suggestedFeedback}</p>
                                      </div>
                                    )}

                                    <div className="flex flex-wrap gap-2">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={busy}
                                        onClick={() => {
                                          // Copy suggestion into manual fields so the instructor can tweak before saving.
                                          setManualScores((p) => ({ ...p, [answer.id]: Number(suggestion.suggestedPoints) }));
                                          setManualFeedback((p) => ({ ...p, [answer.id]: suggestion.suggestedFeedback || "" }));
                                        }}
                                      >
                                        <PenLine className="h-3.5 w-3.5 mr-1.5" /> Copy to fields
                                      </Button>
                                      <Button
                                        size="sm"
                                        disabled={busy || !!suggestion.acceptedAt}
                                        onClick={() => handleAcceptAIGrade(suggestion)}
                                        className="gradient-primary text-primary-foreground border-0"
                                      >
                                        <Check className="h-3.5 w-3.5 mr-1.5" />
                                        {suggestion.acceptedAt ? "Already accepted" : "Accept AI grade"}
                                      </Button>
                                    </div>
                                  </>
                                )}

                                {!suggestion && !busy && (
                                  <p className="text-xs text-muted-foreground">
                                    Generate an AI suggestion to see rubric-aligned per-criterion scoring and feedback.
                                  </p>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {attemptResult.answers.length === 0 && (
            <div className="text-center py-16">
              <FileText className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">No answers found for this attempt</p>
            </div>
          )}

          {essayAnswers.length > 0 && (
            <motion.div 
              variants={fadeInUp} 
              className="flex flex-col sm:flex-row gap-3 justify-end pt-6 mt-8 border-t border-border sticky bottom-0 bg-background/95 backdrop-blur-sm px-4 py-4 rounded-t-lg shadow-lg"
            >
              <Button
                variant="outline"
                onClick={() => setSelectedAttemptId(null)}
                className="order-2 sm:order-1"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Cancel
              </Button>
              <Button
                onClick={handleSaveGrades}
                disabled={saving || needsManualGrading && essayAnswers.some((a) => manualScores[a.id] === undefined)}
                className="order-1 sm:order-2 gradient-primary text-primary-foreground border-0 shadow-lg shadow-primary/20"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    {attemptResult.status === "graded" ? "Update Grades" : "Save Grades"}
                  </>
                )}
              </Button>
            </motion.div>
          )}
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default StudentResponses;
