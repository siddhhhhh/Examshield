import { useState } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Users, FileText, ChevronRight, CheckCircle, XCircle,
  ArrowLeft, BookOpen, MessageSquare,
} from "lucide-react";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { users } from "@/data/mockData";
import { staggerContainer, fadeInUp } from "@/lib/animations";

const StudentResponses = () => {
  const { exams, examAttempts, questions } = useAppSelector((s) => s.data);
  const students = users.filter((u) => u.role === "student");

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  // Step 1: Select student
  if (!selectedStudentId) {
    return (
      <DashboardLayout>
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-4xl mx-auto">
          <motion.div variants={fadeInUp}>
            <h1 className="text-2xl font-bold text-foreground">Student Responses</h1>
            <p className="text-muted-foreground">Select a student to view their exam responses</p>
          </motion.div>

          <motion.div variants={fadeInUp} className="grid sm:grid-cols-2 gap-4">
            {students.map((student) => {
              const attemptCount = examAttempts.filter((a) => a.studentId === student.id).length;
              return (
                <button
                  key={student.id}
                  onClick={() => setSelectedStudentId(student.id)}
                  className="card-premium p-4 text-left hover:shadow-lg transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <img src={student.avatar} alt={student.name} className="w-10 h-10 rounded-full object-cover" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground group-hover:text-primary transition-colors">{student.name}</p>
                      <p className="text-xs text-muted-foreground">{student.email}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <div className="flex items-center gap-3 mt-3 pt-3 border-t border-border">
                    <Badge variant="outline" className="text-xs">{attemptCount} exams taken</Badge>
                  </div>
                </button>
              );
            })}
          </motion.div>
        </motion.div>
      </DashboardLayout>
    );
  }

  // Step 2: Select exam
  const studentAttempts = examAttempts.filter((a) => a.studentId === selectedStudentId);

  if (!selectedExamId) {
    return (
      <DashboardLayout>
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-4xl mx-auto">
          <motion.div variants={fadeInUp} className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSelectedStudentId(null)}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
            <img src={selectedStudent?.avatar} alt="" className="w-8 h-8 rounded-full object-cover" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">{selectedStudent?.name}'s Exams</h1>
              <p className="text-muted-foreground">{studentAttempts.length} exam{studentAttempts.length !== 1 ? "s" : ""} taken</p>
            </div>
          </motion.div>

          {studentAttempts.length === 0 ? (
            <motion.div variants={fadeInUp} className="text-center py-16">
              <BookOpen className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">This student hasn't taken any exams yet</p>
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
                    className="card-premium p-4 text-left hover:shadow-lg transition-all group"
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

  // Step 3: Show responses
  const attempt = studentAttempts.find((a) => a.examId === selectedExamId);
  const exam = exams.find((e) => e.id === selectedExamId);
  const examQuestions = questions.filter((q) => q.examId === selectedExamId);
  const percentage = attempt ? Math.round((attempt.score / attempt.totalScore) * 100) : 0;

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
          <Badge className={`text-sm px-3 py-1 ${percentage >= 70 ? "bg-success/10 text-success border-success/30" : "bg-destructive/10 text-destructive border-destructive/30"}`} variant="outline">
            Score: {attempt?.score}/{attempt?.totalScore} ({percentage}%)
          </Badge>
        </motion.div>

        <motion.div variants={fadeInUp} className="space-y-4">
          {examQuestions.map((q, i) => {
            const studentAnswer = attempt?.answers[q.id];
            const isCorrect = q.type === "mcq" || q.type === "true-false"
              ? studentAnswer === q.correctAnswer
              : null; // Essay/others can't be auto-graded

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
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="outline" className="text-xs capitalize">{q.type}</Badge>
                        <Badge variant="outline" className="text-xs capitalize">{q.difficulty}</Badge>
                        <span className="text-xs text-muted-foreground">{q.points} pts</span>
                      </div>
                      <p className="text-sm text-foreground mb-3">{q.text}</p>

                      {/* MCQ / True-False answers */}
                      {(q.type === "mcq" || q.type === "true-false") && q.options && (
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

                      {/* Essay / Others answers */}
                      {(q.type === "essay" || q.type === "others") && (
                        <div className="p-3 rounded-lg bg-muted/50 border border-border">
                          <div className="flex items-center gap-2 mb-2">
                            <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="text-xs text-muted-foreground font-medium">Student's Response</span>
                          </div>
                          <p className="text-sm text-foreground whitespace-pre-wrap">
                            {typeof studentAnswer === "string" ? studentAnswer : (studentAnswer !== undefined ? String(studentAnswer) : "No response submitted")}
                          </p>
                        </div>
                      )}

                      {/* No answer */}
                      {studentAnswer === undefined && q.type !== "essay" && q.type !== "others" && (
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
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default StudentResponses;
