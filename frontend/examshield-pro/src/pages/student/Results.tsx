import { useState } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Award, TrendingUp, Clock, CheckCircle, XCircle,
  ChevronDown, Shield, ExternalLink, Copy,
  Target, FileText, Download,
} from "lucide-react";
import { AnimatedCounter } from "@/components/shared/AnimatedCounter";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { staggerContainer, fadeInUp } from "@/lib/animations";

const StudentResults = () => {
  const [expandedAttempt, setExpandedAttempt] = useState<string | null>(null);
  const { user } = useAppSelector((s) => s.auth);
  const { exams, examAttempts, questions } = useAppSelector((s) => s.data);

  const studentAttempts = examAttempts.filter((a) => a.studentId === user?.id);

  const overallStats = studentAttempts.length > 0
    ? {
        totalExams: studentAttempts.length,
        avgScore: Math.round(
          studentAttempts.reduce((sum, a) => sum + (a.score / a.totalScore) * 100, 0) / studentAttempts.length
        ),
        bestScore: Math.round(
          Math.max(...studentAttempts.map((a) => (a.score / a.totalScore) * 100))
        ),
        totalPoints: studentAttempts.reduce((sum, a) => sum + a.score, 0),
      }
    : { totalExams: 0, avgScore: 0, bestScore: 0, totalPoints: 0 };

  const getGrade = (pct: number) => {
    if (pct >= 90) return { label: "A+", color: "text-success" };
    if (pct >= 80) return { label: "A", color: "text-success" };
    if (pct >= 70) return { label: "B", color: "text-primary" };
    if (pct >= 60) return { label: "C", color: "text-accent" };
    return { label: "F", color: "text-destructive" };
  };

  return (
    <DashboardLayout>
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="space-y-6 max-w-7xl mx-auto"
      >
        <motion.div variants={fadeInUp}>
          <h1 className="text-2xl font-bold text-foreground">Exam Results</h1>
          <p className="text-muted-foreground">Review your performance across all examinations</p>
        </motion.div>

        <motion.div variants={fadeInUp} className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="hover-lift card-premium border-0">
            <CardContent className="p-5">
              <FileText className="h-5 w-5 text-primary mb-2" />
              <div className="text-2xl font-bold text-foreground"><AnimatedCounter to={overallStats.totalExams} /></div>
              <p className="text-xs text-muted-foreground mt-1">Exams Completed</p>
            </CardContent>
          </Card>
          <Card className="hover-lift card-premium border-0">
            <CardContent className="p-5">
              <TrendingUp className="h-5 w-5 text-success mb-2" />
              <div className="text-2xl font-bold text-foreground"><AnimatedCounter to={overallStats.avgScore} />%</div>
              <p className="text-xs text-muted-foreground mt-1">Average Score</p>
            </CardContent>
          </Card>
          <Card className="hover-lift card-premium border-0">
            <CardContent className="p-5">
              <Award className="h-5 w-5 text-accent mb-2" />
              <div className="text-2xl font-bold text-foreground"><AnimatedCounter to={overallStats.bestScore} />%</div>
              <p className="text-xs text-muted-foreground mt-1">Best Score</p>
            </CardContent>
          </Card>
          <Card className="hover-lift card-premium border-0">
            <CardContent className="p-5">
              <Target className="h-5 w-5 text-secondary mb-2" />
              <div className="text-2xl font-bold text-foreground"><AnimatedCounter to={overallStats.totalPoints} /></div>
              <p className="text-xs text-muted-foreground mt-1">Total Points</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={fadeInUp} className="space-y-4">
          {studentAttempts.length === 0 && (
            <Card className="card-premium border-0">
              <CardContent className="p-12 text-center">
                <Award className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="font-semibold text-foreground mb-1">No results yet</h3>
                <p className="text-sm text-muted-foreground">Complete an exam to see your results here</p>
              </CardContent>
            </Card>
          )}

          {studentAttempts.map((attempt, i) => {
            const exam = exams.find((e) => e.id === attempt.examId);
            const examQuestions = questions.filter((q) => q.examId === attempt.examId);
            const percentage = Math.round((attempt.score / attempt.totalScore) * 100);
            const grade = getGrade(percentage);
            const isExpanded = expandedAttempt === attempt.id;

            return (
              <motion.div
                key={attempt.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
              >
                <Card className="card-premium border-0 overflow-hidden">
                  <CardContent className="p-0">
                    <button
                      onClick={() => setExpandedAttempt(isExpanded ? null : attempt.id)}
                      className="w-full p-5 flex items-center gap-4 text-left hover:bg-muted/30 transition-colors"
                    >
                      <div className="relative w-16 h-16 shrink-0">
                        <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                          <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" className="text-muted" strokeWidth="4" />
                          <motion.circle
                            cx="32" cy="32" r="28" fill="none" stroke="currentColor"
                            className={percentage >= 70 ? "text-success" : percentage >= 50 ? "text-accent" : "text-destructive"}
                            strokeWidth="4" strokeLinecap="round"
                            initial={{ strokeDasharray: "0 175.9" }}
                            animate={{ strokeDasharray: `${percentage * 1.759} 175.9` }}
                            transition={{ duration: 1, delay: i * 0.1 }}
                          />
                        </svg>
                        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-foreground">{percentage}%</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold text-foreground truncate">{exam?.title || "Exam"}</h3>
                          <Badge variant="outline" className="text-xs shrink-0">{exam?.courseCode}</Badge>
                          {attempt.gradingStatus === "pending-review" && (
                            <Badge variant="outline" className="text-xs shrink-0 bg-accent/10 text-accent border-accent/30">⏳ Pending Review</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span>{attempt.score}/{attempt.totalScore} points{attempt.gradingStatus === "pending-review" ? " (partial — essays pending)" : ""}</span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" /> {new Date(attempt.submittedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="mt-2"><Progress value={percentage} className="h-1.5" /></div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className={`text-2xl font-bold ${grade.color}`}>{grade.label}</span>
                        <motion.div animate={{ rotate: isExpanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
                          <ChevronDown className="h-5 w-5 text-muted-foreground" />
                        </motion.div>
                      </div>
                    </button>

                    <motion.div
                      initial={false}
                      animate={{ height: isExpanded ? "auto" : 0, opacity: isExpanded ? 1 : 0 }}
                      transition={{ duration: 0.3, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-5 border-t border-border">
                        <div className="grid grid-cols-3 gap-4 py-4">
                          <div className="text-center">
                            <p className="text-2xl font-bold text-success">{examQuestions.length > 0 ? Math.round(percentage / 100 * examQuestions.length) : "—"}</p>
                            <p className="text-xs text-muted-foreground">Estimated Correct</p>
                          </div>
                          <div className="text-center">
                            <p className="text-2xl font-bold text-destructive">{examQuestions.length > 0 ? examQuestions.length - Math.round(percentage / 100 * examQuestions.length) : "—"}</p>
                            <p className="text-xs text-muted-foreground">Estimated Incorrect</p>
                          </div>
                          <div className="text-center">
                            <p className="text-2xl font-bold text-foreground">{exam?.duration} min</p>
                            <p className="text-xs text-muted-foreground">Duration</p>
                          </div>
                        </div>

                        {examQuestions.length > 0 && (
                          <>
                            <h4 className="text-sm font-semibold text-foreground mb-3">Questions from this exam</h4>
                            <div className="space-y-2">
                              {examQuestions.slice(0, 6).map((q, qi) => (
                                <div key={q.id} className="flex items-start gap-3 p-3 rounded-xl bg-muted/30">
                                  <CheckCircle className="h-4 w-4 text-success shrink-0 mt-0.5" />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm text-foreground">Q{qi + 1}. {q.text}</p>
                                    <div className="flex items-center gap-2 mt-1">
                                      <Badge variant="outline" className="text-xs">{q.difficulty}</Badge>
                                      <span className="text-xs text-muted-foreground">{q.points} pts</span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </>
                        )}

                        {attempt.blockchainHash && (
                          <div className="mt-4 p-4 rounded-xl bg-secondary/5 border border-secondary/20">
                            <div className="flex items-center gap-2 mb-2">
                              <Shield className="h-4 w-4 text-secondary" />
                              <span className="text-sm font-semibold text-foreground">Blockchain Verified</span>
                              <Badge variant="outline" className="text-xs border-success/30 text-success">Verified ✓</Badge>
                            </div>
                            <div className="flex items-center gap-2 mt-2">
                              <code className="text-xs text-muted-foreground font-mono flex-1 truncate">{attempt.blockchainHash}</code>
                              <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(attempt.blockchainHash || ""); }}>
                                <Copy className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" asChild>
                                <a href={`https://etherscan.io/tx/${attempt.txHash}`} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              </Button>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-3 mt-4">
                          <Button variant="outline" size="sm"><Download className="h-4 w-4 mr-2" /> Download Report</Button>
                          {percentage >= 70 && (
                            <Button variant="outline" size="sm" className="border-success/30 text-success hover:bg-success/10">
                              <Award className="h-4 w-4 mr-2" /> Download Certificate
                            </Button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default StudentResults;
