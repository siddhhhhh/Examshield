import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
  Save, PenLine, AlertCircle,
} from "lucide-react";
import { useAppSelector, useAppDispatch } from "@/hooks/useAppDispatch";
import { updateAttemptGrading } from "@/store/slices/dataSlice";
import { users } from "@/data/mockData";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";

const StudentResponses = () => {
  const dispatch = useAppDispatch();
  const { exams, examAttempts, questions } = useAppSelector((s) => s.data);
  const { user } = useAppSelector((s) => s.auth);
  const students = users.filter((u) => u.role === "student");

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [manualScores, setManualScores] = useState<Record<string, number>>({});

  // ── Search & Filter State ─────────────────────────────────
  const [searchQuery, setSearchQuery] = useState("");
  const [filterExamId, setFilterExamId] = useState<string>("all");
  const [filterStudentId, setFilterStudentId] = useState<string>("all");

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  // ── Initialize manual scores when viewing exam responses ───
  useEffect(() => {
    if (!selectedStudentId || !selectedExamId) return;
    const attempt = examAttempts.find(
      (a) => a.studentId === selectedStudentId && a.examId === selectedExamId
    );
    const examQs = questions.filter((q) => q.examId === selectedExamId);
    if (attempt?.manualScores) {
      setManualScores(attempt.manualScores);
    } else {
      const initial: Record<string, number> = {};
      examQs.forEach((q) => {
        if (q.type === "essay" || q.type === "others") {
          initial[q.id] = 0;
        }
      });
      setManualScores(initial);
    }
  }, [selectedStudentId, selectedExamId, examAttempts, questions]);

  // ── Filtered Students (Step 1) ────────────────────────────
  const filteredStudents = useMemo(() => {
    let result = students;

    // Filter by search query (name or email)
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(query) ||
          s.email.toLowerCase().includes(query)
      );
    }

    // Filter by exam (only show students who took this exam)
    if (filterExamId !== "all") {
      const studentIdsWithExam = examAttempts
        .filter((a) => a.examId === filterExamId)
        .map((a) => a.studentId);
      result = result.filter((s) => studentIdsWithExam.includes(s.id));
    }

    return result;
  }, [students, searchQuery, filterExamId, examAttempts]);

  // ── Filtered Student Attempts (Step 2) ────────────────────
  const filteredStudentAttempts = useMemo(() => {
    if (!selectedStudentId) return [];

    let attempts = examAttempts.filter((a) => a.studentId === selectedStudentId);

    // Filter by specific exam if selected
    if (filterExamId !== "all") {
      attempts = attempts.filter((a) => a.examId === filterExamId);
    }

    return attempts;
  }, [selectedStudentId, examAttempts, filterExamId]);

  // ── Clear Filters ─────────────────────────────────────────
  const clearFilters = () => {
    setSearchQuery("");
    setFilterExamId("all");
    setFilterStudentId("all");
  };

  const hasActiveFilters = searchQuery || filterExamId !== "all" || filterStudentId !== "all";

  // Step 1: Select student (with search/filter)
  if (!selectedStudentId) {
    return (
      <DashboardLayout>
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-5xl mx-auto">
          <motion.div variants={fadeInUp}>
            <h1 className="text-2xl font-bold text-foreground">Student Responses</h1>
            <p className="text-muted-foreground">Search and filter students by exam participation</p>
          </motion.div>

          {/* Search & Filter Bar */}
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
            <div className="flex gap-2">
              <Select value={filterExamId} onValueChange={setFilterExamId}>
                <SelectTrigger className="w-[200px]">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Filter by exam" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Exams</SelectItem>
                  {exams.map((exam) => (
                    <SelectItem key={exam.id} value={exam.id}>
                      {exam.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {hasActiveFilters && (
                <Button variant="outline" size="icon" onClick={clearFilters}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </motion.div>

          {/* Filter Summary */}
          {hasActiveFilters && (
            <motion.div variants={fadeInUp} className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>Showing {filteredStudents.length} of {students.length} students</span>
              {filterExamId !== "all" && (
                <Badge variant="secondary" className="text-xs">
                  {exams.find((e) => e.id === filterExamId)?.title}
                </Badge>
              )}
            </motion.div>
          )}

          {/* Student Grid */}
          {filteredStudents.length === 0 ? (
            <motion.div variants={fadeInUp} className="text-center py-16">
              <Users className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">No students match your filters</p>
              <Button variant="link" onClick={clearFilters}>Clear filters</Button>
            </motion.div>
          ) : (
            <motion.div variants={fadeInUp} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStudents.map((student) => {
                const attemptCount = examAttempts.filter((a) => a.studentId === student.id).length;
                const relevantAttempts = filterExamId !== "all"
                  ? examAttempts.filter((a) => a.studentId === student.id && a.examId === filterExamId)
                  : examAttempts.filter((a) => a.studentId === student.id);
                const avgScore = relevantAttempts.length > 0
                  ? Math.round(relevantAttempts.reduce((acc, a) => acc + (a.score / a.totalScore) * 100, 0) / relevantAttempts.length)
                  : null;

                return (
                  <button
                    key={student.id}
                    onClick={() => setSelectedStudentId(student.id)}
                    className="card-premium p-4 text-left hover:shadow-lg transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <img src={student.avatar} alt={student.name} className="w-12 h-12 rounded-full object-cover ring-2 ring-border" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground group-hover:text-primary transition-colors truncate">{student.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{student.email}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                    </div>
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                      <Badge variant="outline" className="text-xs">
                        {attemptCount} exam{attemptCount !== 1 ? "s" : ""} taken
                      </Badge>
                      {avgScore !== null && (
                        <span className={`text-xs font-medium ${avgScore >= 70 ? "text-success" : "text-destructive"}`}>
                          Avg: {avgScore}%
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

  // Step 2: Select exam (with filter inherited)
  const studentAttempts = filteredStudentAttempts;

  if (!selectedExamId) {
    return (
      <DashboardLayout>
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-4xl mx-auto">
          <motion.div variants={fadeInUp} className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSelectedStudentId(null)}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
            <img src={selectedStudent?.avatar} alt="" className="w-10 h-10 rounded-full object-cover ring-2 ring-border" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">{selectedStudent?.name}'s Exams</h1>
              <p className="text-muted-foreground">{studentAttempts.length} exam{studentAttempts.length !== 1 ? "s" : ""} taken</p>
            </div>
          </motion.div>

          {/* Quick Filter for this student's exams */}
          {exams.length > 1 && (
            <motion.div variants={fadeInUp}>
              <Select value={filterExamId} onValueChange={setFilterExamId}>
                <SelectTrigger className="w-[250px]">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Filter by exam" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Exams</SelectItem>
                  {exams.map((exam) => (
                    <SelectItem key={exam.id} value={exam.id}>
                      {exam.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </motion.div>
          )}

          {studentAttempts.length === 0 ? (
            <motion.div variants={fadeInUp} className="text-center py-16">
              <BookOpen className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">
                {filterExamId !== "all" 
                  ? "This student hasn't taken this exam" 
                  : "This student hasn't taken any exams yet"}
              </p>
              {filterExamId !== "all" && (
                <Button variant="link" onClick={() => setFilterExamId("all")}>
                  View all exams
                </Button>
              )}
            </motion.div>
          ) : (
            <motion.div variants={fadeInUp} className="grid sm:grid-cols-2 gap-4">
              {studentAttempts.map((attempt) => {
                const exam = exams.find((e) => e.id === attempt.examId);
                const percentage = Math.round((attempt.score / attempt.totalScore) * 100);
                return (
                  <button
                    key={attempt.id}
                    onClick={() => setSelectedExamId(attempt.examId)}
                    className="card-premium p-5 text-left hover:shadow-lg transition-all group"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-medium text-foreground group-hover:text-primary transition-colors">
                        {exam?.title || "Unknown Exam"}
                      </p>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <p className="text-xs text-muted-foreground mb-3">{exam?.courseCode}</p>
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className={`text-xs ${percentage >= 70 ? "border-success/30 text-success" : "border-destructive/30 text-destructive"}`}>
                        {attempt.score}/{attempt.totalScore} ({percentage}%)
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {new Date(attempt.submittedAt).toLocaleDateString()}
                      </span>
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

  // Step 3: Show responses with manual grading
  const attempt = studentAttempts.find((a) => a.examId === selectedExamId);
  const exam = exams.find((e) => e.id === selectedExamId);
  const examQuestions = questions.filter((q) => q.examId === selectedExamId);
  const percentage = attempt ? Math.round((attempt.score / attempt.totalScore) * 100) : 0;

  const essayQuestions = examQuestions.filter((q) => q.type === "essay" || q.type === "others");
  const gradingStatus = attempt?.gradingStatus || (essayQuestions.length > 0 ? "pending-review" : "auto-graded");
  const needsManualGrading = essayQuestions.length > 0 && gradingStatus !== "graded";

  const handleSaveGrades = () => {
    if (!attempt) return;
    // Auto-grade objective questions
    const autoScore = examQuestions
      .filter((q) => q.type === "mcq" || q.type === "true-false")
      .reduce((sum, q) => {
        const ans = attempt.answers[q.id];
        return sum + (ans !== undefined && ans === q.correctAnswer ? q.points : 0);
      }, 0);
    // Sum manual essay scores
    const manualTotal = Object.values(manualScores).reduce((sum, s) => sum + s, 0);

    dispatch(updateAttemptGrading({
      attemptId: attempt.id,
      score: autoScore + manualTotal,
      manualScores,
      gradingStatus: "graded",
      gradedBy: user?.id,
      gradedAt: new Date().toISOString(),
    }));
    toast({ title: "Grades saved ✓", description: "Manual scores recorded and total updated." });
  };

  return (
    <DashboardLayout>
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-4xl mx-auto">
        <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSelectedExamId(null)}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground">{exam?.title}</h1>
              <p className="text-muted-foreground">
                {selectedStudent?.name} • Submitted {attempt && new Date(attempt.submittedAt).toLocaleString()}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge className={`text-sm px-3 py-1 ${
              gradingStatus === "graded" ? "bg-success/10 text-success border-success/30" :
              gradingStatus === "pending-review" ? "bg-accent/10 text-accent border-accent/30" :
              "bg-secondary/10 text-secondary border-secondary/30"
            }`} variant="outline">
              {gradingStatus === "graded" ? "✓ Graded" :
               gradingStatus === "pending-review" ? "⏳ Needs Review" :
               "Auto-Graded"}
            </Badge>
            <Badge className={`text-sm px-3 py-1 ${percentage >= 70 ? "bg-success/10 text-success border-success/30" : "bg-destructive/10 text-destructive border-destructive/30"}`} variant="outline">
              Score: {attempt?.score}/{attempt?.totalScore} ({percentage}%)
            </Badge>
          </div>
        </motion.div>

        {/* Grading attribution */}
        {attempt?.gradedBy && attempt?.gradedAt && (
          <motion.div variants={fadeInUp} className="flex items-center gap-2 text-sm text-muted-foreground px-4 py-2 rounded-lg bg-muted/50">
            <PenLine className="h-4 w-4" />
            <span>Graded by {users.find((u) => u.id === attempt.gradedBy)?.name || "Instructor"} on {new Date(attempt.gradedAt).toLocaleString()}</span>
          </motion.div>
        )}

        {/* Manual grading needed alert */}
        {needsManualGrading && (
          <motion.div variants={fadeInUp} className="flex items-center gap-3 px-4 py-3 rounded-xl border border-accent/30 bg-accent/5">
            <AlertCircle className="h-5 w-5 text-accent shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-foreground">Manual grading required</p>
              <p className="text-xs text-muted-foreground">
                {essayQuestions.length} essay/text question{essayQuestions.length !== 1 ? "s" : ""} need{essayQuestions.length === 1 ? "s" : ""} instructor scoring. MCQ answers are auto-graded.
              </p>
            </div>
          </motion.div>
        )}

        <motion.div variants={fadeInUp} className="space-y-4">
          {examQuestions.map((q, i) => {
            const studentAnswer = attempt?.answers[q.id];
            const isObjective = q.type === "mcq" || q.type === "true-false";
            const isCorrect = isObjective ? studentAnswer === q.correctAnswer : null;
            const isEssay = q.type === "essay" || q.type === "others";

            return (
              <Card key={q.id} className="card-premium border-0">
                <CardContent className="p-5">
                  <div className="flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-sm font-bold ${
                      isCorrect === true ? "bg-success/10 text-success" :
                      isCorrect === false ? "bg-destructive/10 text-destructive" :
                      "bg-muted text-muted-foreground"
                    }`}>
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <Badge variant="outline" className="text-xs capitalize">{q.type}</Badge>
                        <Badge variant="outline" className="text-xs capitalize">{q.difficulty}</Badge>
                        <span className="text-xs text-muted-foreground">{q.points} pts</span>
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
                      <p className="text-sm text-foreground mb-3">{q.text}</p>

                      {/* MCQ / True-False answers (auto-graded, read-only) */}
                      {isObjective && q.options && (
                        <div className="space-y-2 mb-3">
                          {q.options.map((opt, oi) => {
                            const isStudentChoice = studentAnswer === oi;
                            const isCorrectOption = q.correctAnswer === oi;
                            return (
                              <div
                                key={oi}
                                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm border ${
                                  isStudentChoice && isCorrectOption ? "bg-success/10 border-success/30 text-foreground" :
                                  isStudentChoice && !isCorrectOption ? "bg-destructive/10 border-destructive/30 text-foreground" :
                                  isCorrectOption ? "bg-success/5 border-success/20 text-foreground" :
                                  "border-border text-muted-foreground"
                                }`}
                              >
                                <span className="w-6 h-6 rounded-md flex items-center justify-center text-xs font-medium border border-current/20 shrink-0">
                                  {String.fromCharCode(65 + oi)}
                                </span>
                                <span className="flex-1">{opt}</span>
                                {isStudentChoice && isCorrectOption && <CheckCircle className="h-4 w-4 text-success shrink-0" />}
                                {isStudentChoice && !isCorrectOption && <XCircle className="h-4 w-4 text-destructive shrink-0" />}
                                {!isStudentChoice && isCorrectOption && <CheckCircle className="h-4 w-4 text-success/50 shrink-0" />}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Essay / Others — student response + manual score input */}
                      {isEssay && (
                        <div className="space-y-3">
                          <div className="p-3 rounded-lg bg-muted/50 border border-border">
                            <div className="flex items-center gap-2 mb-2">
                              <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground font-medium">Student's Response</span>
                            </div>
                            <p className="text-sm text-foreground whitespace-pre-wrap">
                              {typeof studentAnswer === "string" ? studentAnswer : (studentAnswer !== undefined ? String(studentAnswer) : "No response submitted")}
                            </p>
                          </div>
                          {/* Manual score input */}
                          <div className="flex items-center gap-3 p-3 rounded-lg border border-accent/20 bg-accent/5">
                            <PenLine className="h-4 w-4 text-accent shrink-0" />
                            <span className="text-sm font-medium text-foreground">Score:</span>
                            <Input
                              type="number"
                              min={0}
                              max={q.points}
                              value={manualScores[q.id] ?? 0}
                              onChange={(e) => setManualScores((prev) => ({
                                ...prev,
                                [q.id]: Math.min(q.points, Math.max(0, Number(e.target.value) || 0)),
                              }))}
                              className="w-20 h-8 text-center text-sm"
                            />
                            <span className="text-sm text-muted-foreground">/ {q.points}</span>
                          </div>
                        </div>
                      )}

                      {/* No answer submitted */}
                      {studentAnswer === undefined && !isEssay && (
                        <p className="text-xs text-muted-foreground italic">No answer submitted</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {examQuestions.length === 0 && (
            <div className="text-center py-16">
              <FileText className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">No questions found for this exam</p>
            </div>
          )}

          {/* Save Grades Button (for essays) */}
          {essayQuestions.length > 0 && (
            <motion.div variants={fadeInUp} className="sticky bottom-4 flex justify-end">
              <Button
                onClick={handleSaveGrades}
                className="gradient-primary text-primary-foreground border-0 shadow-lg shadow-primary/20"
              >
                <Save className="h-4 w-4 mr-2" />
                {gradingStatus === "graded" ? "Update Grades" : "Save Grades"}
              </Button>
            </motion.div>
          )}
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default StudentResponses;
