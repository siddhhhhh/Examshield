import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FileText, Users, TrendingUp, Plus,
  AlertTriangle, Eye, Edit, Archive, Trash2, X, Loader2,
} from "lucide-react";
import { AnimatedCounter } from "@/components/shared/AnimatedCounter";
import { useAppSelector, useAppDispatch } from "@/hooks/useAppDispatch";
import { useNavigate } from "react-router-dom";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";
import * as api from "@/lib/api";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";

const InstructorDashboard = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const accessToken = useAppSelector((s) => s.auth.accessToken);

  const [exams, setExams] = useState<api.ApiExam[]>([]);
  const [violations, setViolations] = useState<api.IntegrityViolation[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [dashboardStats, setDashboardStats] = useState<api.DashboardStats | null>(null);

  const fetchData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const [examsList, allViolations, stats] = await Promise.all([
        api.listExams(accessToken),
        Promise.all(
          (await api.listExams(accessToken))
            .filter((e) => e.isPublished)
            .map((e) => api.listViolationsForExam(accessToken, e.id).catch(() => []))
        ).then((arr) => arr.flat()),
        api.getDashboardStats(accessToken).catch(() => null),
      ]);
      setExams(Array.isArray(examsList) ? examsList : []);
      setViolations(allViolations);
      setDashboardStats(stats);
    } catch (e) {
      toast({ title: "Failed to load data", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const now = new Date();
  const activeExams = exams.filter((e) => {
    if (!e.isPublished) return false;
    const start = new Date(e.startTime);
    const end = new Date(e.endTime);
    return start <= now && end >= now;
  });

  const upcomingExams = exams.filter((e) => {
    if (!e.isPublished) return false;
    const start = new Date(e.startTime);
    return start > now;
  });

  const stats = [
    { label: "Active Exams", value: dashboardStats?.activeExams ?? activeExams.length, icon: FileText, color: "text-primary" },
    { label: "Upcoming Exams", value: dashboardStats?.upcomingExams ?? upcomingExams.length, icon: Users, color: "text-secondary" },
    { label: "Integrity Alerts", value: dashboardStats?.integrityAlerts ?? violations.filter((v) => !v.reviewed).length, icon: AlertTriangle, color: "text-accent" },
    { label: "Total Exams", value: dashboardStats?.totalExams ?? exams.length, icon: TrendingUp, color: "text-success" },
  ];

  const getExamStatus = (exam: api.ApiExam): string => {
    if (!exam.isPublished) return "draft";
    const start = new Date(exam.startTime);
    const end = new Date(exam.endTime);
    const now = new Date();
    if (now < start) return "upcoming";
    if (now >= start && now <= end) return "in-progress";
    return "completed";
  };

  const statusColor = (status: string) => {
    switch (status) {
      case "in-progress": return "gradient-primary text-primary-foreground border-0";
      case "completed": return "bg-success/10 text-success border-success/20";
      case "upcoming": return "bg-muted text-muted-foreground";
      default: return "";
    }
  };

  const handleDelete = async () => {
    if (!deleteId || !accessToken) return;
    try {
      await api.deleteExam(accessToken, deleteId);
      toast({ title: "Exam deleted", description: "The exam has been permanently removed." });
      setDeleteId(null);
      void fetchData();
    } catch (e) {
      toast({ title: "Delete failed", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    }
  };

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
            <h1 className="text-2xl font-bold text-foreground">Exam Management Hub</h1>
            <p className="text-muted-foreground">Manage your exams and track student performance</p>
          </div>
          <Button
            className="gradient-primary text-primary-foreground border-0 shadow-lg shadow-primary/20"
            onClick={() => navigate("/instructor/exams/new")}
          >
            <Plus className="h-4 w-4 mr-2" /> Create Exam
          </Button>
        </motion.div>

        <motion.div variants={fadeInUp} className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {stats.map((stat, i) => (
            <Card key={i} className="hover-lift card-premium border-0">
              <CardContent className="p-5">
                <stat.icon className={`h-5 w-5 ${stat.color} mb-2`} />
                <div className="text-2xl font-bold text-foreground">
                  <AnimatedCounter to={stat.value} />
                </div>
                <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
              </CardContent>
            </Card>
          ))}
        </motion.div>

        <motion.div variants={fadeInUp}>
          <Card className="card-premium border-0">
            <CardHeader><CardTitle className="text-lg">Exam Management</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="text-left py-3 px-2 font-medium">Exam</th>
                      <th className="text-left py-3 px-2 font-medium hidden md:table-cell">Course</th>
                      <th className="text-left py-3 px-2 font-medium">Status</th>
                      <th className="text-left py-3 px-2 font-medium hidden md:table-cell">Date</th>
                      <th className="text-right py-3 px-2 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center">
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                        </td>
                      </tr>
                    ) : exams.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-muted-foreground">
                          No exams created yet
                        </td>
                      </tr>
                    ) : (
                      exams.map((exam, i) => {
                        const status = getExamStatus(exam);
                        return (
                          <motion.tr
                            key={exam.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.05 }}
                            className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors"
                          >
                            <td className="py-3 px-2 font-medium text-foreground">{exam.title}</td>
                            <td className="py-3 px-2 text-muted-foreground hidden md:table-cell font-mono text-xs">
                              {(exam.settings as Record<string, unknown>)?.courseCode as string || "N/A"}
                            </td>
                            <td className="py-3 px-2">
                              <Badge variant={status === "completed" ? "secondary" : "default"} className={statusColor(status)}>
                                {status}
                              </Badge>
                            </td>
                            <td className="py-3 px-2 text-muted-foreground hidden md:table-cell">
                              {new Date(exam.startTime).toLocaleDateString()}
                            </td>
                            <td className="py-3 px-2 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate(`/instructor/exams/${exam.id}/analytics`)} aria-label="View exam">
                                  <Eye className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate(`/instructor/exams/${exam.id}`)} aria-label="Edit exam">
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(exam.id)} aria-label="Delete exam">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </td>
                          </motion.tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Integrity Alerts */}
        {violations.filter((v) => !v.reviewed).length > 0 && (
          <motion.div variants={fadeInUp}>
            <Card className="card-premium border-0">
              <CardHeader><CardTitle className="text-lg">Recent Integrity Alerts</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {violations.filter((v) => !v.reviewed).slice(0, 10).map((violation, i) => (
                  <motion.div
                    key={violation.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="flex items-start gap-3 p-3 rounded-xl bg-muted/50"
                  >
                    <AlertTriangle className={`h-4 w-4 mt-0.5 shrink-0 ${
                      violation.severity === "critical" ? "text-destructive" : violation.severity === "high" ? "text-accent" : "text-primary"
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{violation.violationType}</p>
                      <p className="text-xs text-muted-foreground">
                        {violation.attempt?.studentId} — {new Date(violation.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={violation.severity === "critical" ? "destructive" : "outline"} className="text-xs">{violation.severity}</Badge>
                    </div>
                  </motion.div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </motion.div>

      <DeleteConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Delete Exam"
        description="This will permanently delete this exam and all associated questions. This action cannot be undone."
        onConfirm={handleDelete}
      />
    </DashboardLayout>
  );
};

export default InstructorDashboard;
