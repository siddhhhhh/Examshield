import { useState } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FileText, Users, TrendingUp, Plus,
  AlertTriangle, Eye, Edit, Archive, Trash2, X,
} from "lucide-react";
import { AnimatedCounter } from "@/components/shared/AnimatedCounter";
import { useAppSelector, useAppDispatch } from "@/hooks/useAppDispatch";
import { archiveExam, deleteExam, updateExam, dismissAlert } from "@/store/slices/dataSlice";
import { ExamEditDialog } from "@/components/instructor/ExamEditDialog";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { type Exam } from "@/data/mockData";
import { useNavigate } from "react-router-dom";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";

const InstructorDashboard = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { exams, integrityAlerts, examAttempts } = useAppSelector((s) => s.data);

  const [editExam, setEditExam] = useState<Exam | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const activeExams = exams.filter((e) => e.status === "in-progress" || e.status === "upcoming");

  const stats = [
    { label: "Active Exams", value: activeExams.length, icon: FileText, color: "text-primary" },
    { label: "Total Students", value: examAttempts.length, icon: Users, color: "text-secondary" },
    { label: "Avg. Completion", value: 94, icon: TrendingUp, color: "text-success", suffix: "%" },
    { label: "Integrity Alerts", value: integrityAlerts.length, icon: AlertTriangle, color: "text-accent" },
  ];

  const statusColor = (status: string) => {
    switch (status) {
      case "in-progress": return "gradient-primary text-primary-foreground border-0";
      case "completed": return "bg-success/10 text-success border-success/20";
      case "upcoming": return "bg-muted text-muted-foreground";
      default: return "";
    }
  };

  const handleEditSave = (exam: Exam) => {
    dispatch(updateExam(exam));
    toast({ title: "Exam updated", description: `"${exam.title}" has been updated.` });
  };

  const handleDelete = () => {
    if (deleteId) {
      dispatch(deleteExam(deleteId));
      toast({ title: "Exam deleted", description: "The exam has been permanently removed." });
      setDeleteId(null);
    }
  };

  const handleArchive = (id: string) => {
    dispatch(archiveExam(id));
    toast({ title: "Exam archived", description: "The exam has been archived." });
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
                  <AnimatedCounter to={stat.value} />{stat.suffix || ""}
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
                    {exams.map((exam, i) => (
                      <motion.tr
                        key={exam.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors"
                      >
                        <td className="py-3 px-2 font-medium text-foreground">{exam.title}</td>
                        <td className="py-3 px-2 text-muted-foreground hidden md:table-cell font-mono text-xs">{exam.courseCode}</td>
                        <td className="py-3 px-2">
                          <Badge variant={exam.status === "archived" ? "outline" : exam.status === "completed" ? "secondary" : "default"} className={statusColor(exam.status)}>
                            {exam.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-2 text-muted-foreground hidden md:table-cell">
                          {new Date(exam.date).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-2 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate(`/instructor/exams`)} aria-label="View exam">
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setEditExam(exam); setEditOpen(true); }} aria-label="Edit exam">
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleArchive(exam.id)} aria-label="Archive exam">
                              <Archive className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(exam.id)} aria-label="Delete exam">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {exams.length === 0 && (
                <div className="p-12 text-center">
                  <FileText className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                  <p className="text-muted-foreground">No exams created yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Integrity Alerts */}
        {integrityAlerts.length > 0 && (
          <motion.div variants={fadeInUp}>
            <Card className="card-premium border-0">
              <CardHeader><CardTitle className="text-lg">Recent Integrity Alerts</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {integrityAlerts.map((alert, i) => (
                  <motion.div
                    key={alert.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="flex items-start gap-3 p-3 rounded-xl bg-muted/50"
                  >
                    <AlertTriangle className={`h-4 w-4 mt-0.5 shrink-0 ${
                      alert.severity === "critical" ? "text-destructive" : alert.severity === "warning" ? "text-accent" : "text-primary"
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{alert.message}</p>
                      <p className="text-xs text-muted-foreground">{alert.studentName} — {alert.examTitle}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={alert.severity === "critical" ? "destructive" : "outline"} className="text-xs">{alert.severity}</Badge>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => dispatch(dismissAlert(alert.id))}>
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </motion.div>

      <ExamEditDialog open={editOpen} onOpenChange={setEditOpen} exam={editExam} onSave={handleEditSave} />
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
