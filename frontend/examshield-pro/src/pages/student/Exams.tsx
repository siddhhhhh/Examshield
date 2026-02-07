import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Search, Clock, BookOpen, Calendar, Play, CheckCircle,
  AlertCircle, ArrowRight, FileText, Loader2,
} from "lucide-react";
import { useAppSelector, useAppDispatch } from "@/hooks/useAppDispatch";
import { useNavigate } from "react-router-dom";
import { useExamNavigation } from "@/hooks/useExamNavigation";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { setExams, setExamAttempts } from "@/store/slices/dataSlice";
import * as api from "@/lib/api";
import type { Exam, ExamAttempt } from "@/data/mockData";

/** Map GET /exams list item (role-aware: student gets available+upcoming+ended) to Exam */
function listItemToExam(e: api.ListExamItem): Exam {
  const status =
    e.inProgressAttemptId
      ? "in-progress"
      : e.listType === "ended"
        ? "archived"
        : "upcoming";
  return {
    id: e.id,
    title: e.title,
    description: e.description ?? "",
    duration: e.durationMinutes,
    totalQuestions: e.questionCount ?? 0,
    status,
    date: e.startTime,
    instructorId: e.createdById,
    courseCode: (e.settings as Record<string, unknown>)?.courseCode as string ?? "",
    startTime: e.startTime,
    endTime: e.endTime,
    isPublished: e.isPublished,
    settings: e.settings,
  };
}

function apiAttemptToExamAttempt(
  a: { id: string; examId: string; serverSubmitTime: string | null; serverStartTime: string; score: number | null; maxScore: number | null },
  studentId: string
): ExamAttempt {
  const totalScore = a.maxScore ?? 0;
  const score = a.score ?? 0;
  return {
    id: a.id,
    examId: a.examId,
    studentId,
    score,
    totalScore,
    submittedAt: a.serverSubmitTime ?? a.serverStartTime,
    answers: {},
  };
}

const StudentExams = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { navigateToExam } = useExamNavigation();
  const { user, accessToken } = useAppSelector((s) => s.auth);
  const { exams, examAttempts } = useAppSelector((s) => s.data);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchExams = useCallback(async () => {
    const token = typeof accessToken === "string" ? accessToken.trim() : "";
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const [examListFromApi, myAttempts] = await Promise.all([
        api.listExams(token),
        api.getMyAttempts(token),
      ]);
      const examList: Exam[] = examListFromApi.map(listItemToExam);
      dispatch(setExams(examList));
      const studentId = user?.id ?? "";
      const attempts: ExamAttempt[] = myAttempts
        .filter((a) => a.status !== "in_progress")
        .map((a) => apiAttemptToExamAttempt(a, studentId));
      dispatch(setExamAttempts(attempts));
    } catch {
      // Keep existing state on error
    } finally {
      setLoading(false);
    }
  }, [accessToken, dispatch, user?.id]);

  useEffect(() => {
    if (user?.role === "student") void fetchExams();
    else setLoading(false);
  }, [user?.role, fetchExams]);

  const studentAttempts = examAttempts.filter((a) => a.studentId === user?.id);
  const completedExamIds = studentAttempts.map((a) => a.examId);

  const filteredExams = exams.filter((exam) => {
    const matchesSearch =
      exam.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      exam.courseCode.toLowerCase().includes(searchQuery.toLowerCase());
    if (activeTab === "all") return matchesSearch;
    if (activeTab === "upcoming") return matchesSearch && exam.status === "upcoming";
    if (activeTab === "in-progress") return matchesSearch && exam.status === "in-progress";
    if (activeTab === "completed") return matchesSearch && completedExamIds.includes(exam.id);
    return matchesSearch;
  });

  const statusConfig = {
    "in-progress": { label: "In Progress", class: "bg-accent/15 text-accent border-accent/30", icon: Play },
    upcoming: { label: "Upcoming", class: "bg-secondary/10 text-secondary border-secondary/30", icon: Calendar },
    completed: { label: "Completed", class: "bg-success/10 text-success border-success/30", icon: CheckCircle },
    archived: { label: "Archived", class: "bg-muted text-muted-foreground border-border", icon: FileText },
  };

  const inProgressExam = exams.find((e) => e.status === "in-progress");

  return (
    <DashboardLayout>
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="space-y-6 max-w-7xl mx-auto"
      >
        <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">My Exams</h1>
            <p className="text-muted-foreground">View and manage all your examinations</p>
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search exams..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 h-10" />
            </div>
          </div>
        </motion.div>

        {inProgressExam && (
          <motion.div
            variants={fadeInUp}
            className="bg-accent/10 border border-accent/30 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center">
                <AlertCircle className="h-5 w-5 text-accent" />
              </div>
              <div>
                <p className="font-semibold text-foreground">Exam in Progress</p>
                <p className="text-sm text-muted-foreground">{inProgressExam.title} — Resume before time expires</p>
              </div>
            </div>
            <Button
              className="gradient-primary text-primary-foreground border-0 animate-pulse-glow shrink-0"
              onClick={() => navigateToExam(inProgressExam.id)}
            >
              <Play className="h-4 w-4 mr-2" /> Resume Now
            </Button>
          </motion.div>
        )}

        <motion.div variants={fadeInUp}>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="bg-muted/60 h-11">
              <TabsTrigger value="all" className="data-[state=active]:bg-card">All Exams</TabsTrigger>
              <TabsTrigger value="upcoming" className="data-[state=active]:bg-card">Upcoming</TabsTrigger>
              <TabsTrigger value="in-progress" className="data-[state=active]:bg-card">In Progress</TabsTrigger>
              <TabsTrigger value="completed" className="data-[state=active]:bg-card">Completed</TabsTrigger>
            </TabsList>

            <TabsContent value={activeTab} className="mt-6">
              {loading ? (
                <Card className="card-premium border-0">
                  <CardContent className="p-12 flex flex-col items-center justify-center gap-3">
                    <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Loading your exams...</p>
                  </CardContent>
                </Card>
              ) : filteredExams.length === 0 ? (
                <Card className="card-premium border-0">
                  <CardContent className="p-12 text-center">
                    <FileText className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                    <h3 className="font-semibold text-foreground mb-1">
                      {exams.length === 0 ? "No exams available yet" : "No exams found"}
                    </h3>
                    <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                      {exams.length === 0
                        ? "Exams your instructor publishes will appear here. Available exams are open for taking; upcoming exams are scheduled for later. Ask your instructor to create and publish an exam."
                        : "Try adjusting your search or filter criteria."}
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredExams.map((exam, i) => {
                    const status = statusConfig[exam.status] || statusConfig.archived;
                    const attempt = studentAttempts.find((a) => a.examId === exam.id);
                    const StatusIcon = status.icon;

                    return (
                      <motion.div
                        key={exam.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.06 }}
                      >
                        <Card className="hover-lift card-premium border-0 h-full flex flex-col">
                          <CardHeader className="pb-3">
                            <div className="flex items-center justify-between">
                              <Badge variant="outline" className={status.class}>
                                <StatusIcon className="h-3 w-3 mr-1" />
                                {status.label}
                              </Badge>
                              <span className="text-xs text-muted-foreground font-mono">{exam.courseCode}</span>
                            </div>
                            <CardTitle className="text-base mt-2">{exam.title}</CardTitle>
                          </CardHeader>
                          <CardContent className="flex-1 flex flex-col">
                            <p className="text-xs text-muted-foreground mb-4 line-clamp-2">{exam.description}</p>

                            <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                              <span className="flex items-center gap-1.5">
                                <Clock className="h-3.5 w-3.5" /> {exam.duration} min
                              </span>
                              <span className="flex items-center gap-1.5">
                                <BookOpen className="h-3.5 w-3.5" /> {exam.totalQuestions} Qs
                              </span>
                            </div>

                            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
                              <Calendar className="h-3.5 w-3.5" />
                              {new Date(exam.date).toLocaleDateString("en-US", {
                                weekday: "short", month: "short", day: "numeric",
                                hour: "2-digit", minute: "2-digit",
                              })}
                            </div>

                            {attempt && (
                              <div className="bg-success/10 rounded-lg p-3 mb-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-sm font-medium text-success">Score: {attempt.score}/{attempt.totalScore}</span>
                                  <span className="text-xs text-success">{Math.round((attempt.score / attempt.totalScore) * 100)}%</span>
                                </div>
                              </div>
                            )}

                            <div className="mt-auto pt-2">
                              {exam.status === "in-progress" ? (
                                <Button className="w-full gradient-primary text-primary-foreground border-0" onClick={() => navigateToExam(exam.id)}>
                                  <Play className="h-4 w-4 mr-2" /> Resume Exam
                                </Button>
                              ) : exam.status === "upcoming" ? (
                                <Button className="w-full gradient-primary text-primary-foreground border-0" onClick={() => navigateToExam(exam.id)}>
                                  Start Exam <ArrowRight className="h-4 w-4 ml-2" />
                                </Button>
                              ) : attempt ? (
                                <Button variant="outline" className="w-full" onClick={() => navigate(`/student/results?exam=${exam.id}`)}>
                                  View Results <ArrowRight className="h-4 w-4 ml-2" />
                                </Button>
                              ) : (
                                <Button variant="outline" className="w-full" disabled>Archived</Button>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default StudentExams;
