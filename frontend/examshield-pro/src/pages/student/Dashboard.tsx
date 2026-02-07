import { motion } from "framer-motion";
import { useEffect, useMemo, useCallback } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen, Clock, Award, TrendingUp, Play,
  CheckCircle, AlertCircle, Flame, Calendar,
} from "lucide-react";
import { AnimatedCounter } from "@/components/shared/AnimatedCounter";
import { useAppSelector, useAppDispatch } from "@/hooks/useAppDispatch";
import { useExamNavigation } from "@/hooks/useExamNavigation";
import { motivationalQuotes, type Exam, type ExamAttempt } from "@/data/mockData";
import { useNavigate } from "react-router-dom";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { setExams, setExamAttempts } from "@/store/slices/dataSlice";
import * as api from "@/lib/api";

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
  a: {
    id: string;
    examId: string;
    status: string;
    serverStartTime: string;
    serverSubmitTime: string | null;
    score: number | null;
    maxScore: number | null;
  },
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

const StudentDashboard = () => {
  const dispatch = useAppDispatch();
  const { user, accessToken } = useAppSelector((s) => s.auth);
  const { exams, examAttempts } = useAppSelector((s) => s.data);
  const navigate = useNavigate();
  const { navigateToExam } = useExamNavigation();

  const fetchStudentData = useCallback(async () => {
    const token = typeof accessToken === "string" ? accessToken.trim() : "";
    if (!token) return;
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
    }
  }, [accessToken, dispatch, user?.id]);

  useEffect(() => {
    if (user?.role === "student") void fetchStudentData();
  }, [user?.role, fetchStudentData]);

  const upcomingExams = exams.filter(
    (e) => e.status === "upcoming" || e.status === "in-progress"
  );
  const pastAttempts = examAttempts.filter((a) => a.studentId === user?.id);
  const quote = useMemo(
    () => motivationalQuotes[Math.floor(Math.random() * motivationalQuotes.length)],
    []
  );

  const avgScore = pastAttempts.length > 0
    ? Math.round(pastAttempts.reduce((sum, a) => sum + (a.score / a.totalScore) * 100, 0) / pastAttempts.length)
    : 0;

  const stats = [
    { label: "Exams Taken", value: pastAttempts.length, icon: BookOpen, color: "text-primary" },
    { label: "Average Score", value: avgScore, icon: TrendingUp, color: "text-success", suffix: "%" },
    { label: "Completion Rate", value: 95, icon: CheckCircle, color: "text-primary", suffix: "%" },
    { label: "Day Streak", value: 12, icon: Flame, color: "text-accent" },
  ];

  const recentActivity = pastAttempts.slice(0, 4).map((attempt) => {
    const exam = exams.find((e) => e.id === attempt.examId);
    const pct = Math.round((attempt.score / attempt.totalScore) * 100);
    return {
      text: `Completed ${exam?.title || "Exam"} — ${pct}%`,
      time: new Date(attempt.submittedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      type: "success" as const,
    };
  });

  return (
    <DashboardLayout>
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="space-y-6 max-w-7xl mx-auto"
      >
        {/* Welcome Hero */}
        <motion.div
          variants={fadeInUp}
          className="relative overflow-hidden rounded-2xl gradient-primary p-8 text-primary-foreground"
        >
          <div className="relative z-10">
            <h1 className="text-2xl md:text-3xl font-bold mb-2">
              Welcome back, {user?.name || "Student"}! 🎓
            </h1>
            <p className="text-primary-foreground/80 text-sm md:text-base italic max-w-xl">
              &ldquo;{quote}&rdquo;
            </p>
          </div>
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-primary-foreground/10 rounded-full" />
          <div className="absolute -bottom-8 -right-4 w-24 h-24 bg-primary-foreground/5 rounded-full" />
        </motion.div>

        {/* Stats */}
        <motion.div variants={fadeInUp} className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {stats.map((stat, i) => (
            <Card key={i} className="hover-lift card-premium border-0">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-2">
                  <stat.icon className={`h-5 w-5 ${stat.color}`} />
                </div>
                <div className="text-2xl font-bold text-foreground">
                  <AnimatedCounter to={stat.value} />
                  {stat.suffix || ""}
                </div>
                <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
              </CardContent>
            </Card>
          ))}
        </motion.div>

        {/* Resume Exam Banner */}
        {upcomingExams.some((e) => e.status === "in-progress") && (
          <motion.div
            variants={fadeInUp}
            className="bg-accent/10 border border-accent/30 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-accent shrink-0" />
              <div>
                <p className="font-medium text-foreground">You have an exam in progress</p>
                <p className="text-sm text-muted-foreground">
                  {exams.find((e) => e.status === "in-progress")?.title} — Resume before time expires
                </p>
              </div>
            </div>
            <Button
              className="gradient-primary text-primary-foreground border-0 animate-pulse-glow shrink-0"
              onClick={() => {
                const inProgress = exams.find((e) => e.status === "in-progress");
                if (inProgress) navigateToExam(inProgress.id);
              }}
            >
              <Play className="h-4 w-4 mr-2" /> Resume Exam
            </Button>
          </motion.div>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Upcoming Exams */}
          <motion.div variants={fadeInUp} className="lg:col-span-2">
            <h2 className="text-lg font-semibold mb-4 text-foreground flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" /> Upcoming Exams
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              {upcomingExams.map((exam) => (
                <Card
                  key={exam.id}
                  className="hover-lift card-premium border-0 cursor-pointer"
                  onClick={() => navigateToExam(exam.id)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <Badge
                        variant={exam.status === "in-progress" ? "default" : "secondary"}
                        className={
                          exam.status === "in-progress"
                            ? "gradient-primary text-primary-foreground border-0"
                            : "bg-muted text-muted-foreground"
                        }
                      >
                        {exam.status === "in-progress" ? "In Progress" : "Upcoming"}
                      </Badge>
                      <span className="text-xs text-muted-foreground font-mono">{exam.courseCode}</span>
                    </div>
                    <CardTitle className="text-base mt-2">{exam.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground mb-3">{exam.description}</p>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {exam.duration} min
                      </span>
                      <span className="flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5" /> {exam.totalQuestions} Q
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      {new Date(exam.date).toLocaleDateString("en-US", {
                        weekday: "short", month: "short", day: "numeric",
                        hour: "2-digit", minute: "2-digit",
                      })}
                    </p>
                  </CardContent>
                </Card>
              ))}
              {upcomingExams.length === 0 && (
                <Card className="card-premium border-0 col-span-2">
                  <CardContent className="p-8 text-center">
                    <Calendar className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-muted-foreground">No upcoming exams</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </motion.div>

          {/* Activity Timeline */}
          <motion.div variants={fadeInUp}>
            <h2 className="text-lg font-semibold mb-4 text-foreground flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-accent" /> Recent Activity
            </h2>
            <Card className="card-premium border-0">
              <CardContent className="p-4">
                <div className="space-y-0">
                  {recentActivity.length > 0 ? recentActivity.map((item, i) => (
                    <div key={i} className="flex gap-3 pb-4 last:pb-0">
                      <div className="flex flex-col items-center">
                        <div className="w-2.5 h-2.5 rounded-full mt-1.5 bg-success" />
                        {i < recentActivity.length - 1 && (
                          <div className="w-px flex-1 bg-border mt-1" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 pb-2">
                        <p className="text-sm text-foreground">{item.text}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{item.time}</p>
                      </div>
                    </div>
                  )) : (
                    <p className="text-sm text-muted-foreground text-center py-4">No recent activity</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Past Results */}
        <motion.div variants={fadeInUp}>
          <h2 className="text-lg font-semibold mb-4 text-foreground flex items-center gap-2">
            <Award className="h-5 w-5 text-accent" /> Recent Results
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pastAttempts.slice(0, 3).map((attempt, i) => {
              const exam = exams.find((e) => e.id === attempt.examId);
              const percentage = Math.round((attempt.score / attempt.totalScore) * 100);
              return (
                <Card key={attempt.id} className="hover-lift card-premium border-0">
                  <CardContent className="p-5 flex items-center gap-4">
                    <div className="relative w-14 h-14 shrink-0">
                      <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                        <circle cx="28" cy="28" r="24" fill="none" stroke="currentColor" className="text-muted" strokeWidth="4" />
                        <motion.circle
                          cx="28" cy="28" r="24" fill="none" stroke="currentColor"
                          className={percentage >= 70 ? "text-success" : percentage >= 50 ? "text-accent" : "text-destructive"}
                          strokeWidth="4" strokeLinecap="round"
                          initial={{ strokeDasharray: "0 150.8" }}
                          animate={{ strokeDasharray: `${percentage * 1.508} 150.8` }}
                          transition={{ duration: 1, delay: i * 0.15 }}
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-foreground">
                        {percentage}%
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">{exam?.title || "Exam"}</p>
                      <p className="text-sm text-muted-foreground">{attempt.score}/{attempt.totalScore} points</p>
                      <p className="text-xs text-muted-foreground">{new Date(attempt.submittedAt).toLocaleDateString()}</p>
                    </div>
                    <Award className={`h-5 w-5 shrink-0 ${percentage >= 90 ? "text-accent" : "text-muted-foreground/20"}`} />
                  </CardContent>
                </Card>
              );
            })}
            {pastAttempts.length === 0 && (
              <Card className="card-premium border-0 col-span-3">
                <CardContent className="p-8 text-center">
                  <Award className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-muted-foreground">No exam results yet</p>
                </CardContent>
              </Card>
            )}
          </div>
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default StudentDashboard;
