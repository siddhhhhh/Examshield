import { useState } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus, Search, Eye, Edit, Archive, Copy, Trash2,
  Clock, Users, FileText, Play, TrendingUp,
} from "lucide-react";
import { useAppSelector, useAppDispatch } from "@/hooks/useAppDispatch";
import { archiveExam, deleteExam, duplicateExam, updateExam } from "@/store/slices/dataSlice";
import { ExamEditDialog } from "@/components/instructor/ExamEditDialog";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { type Exam } from "@/data/mockData";
import { useNavigate } from "react-router-dom";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";

const InstructorExams = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { exams, examAttempts } = useAppSelector((s) => s.data);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [editExam, setEditExam] = useState<Exam | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const statusConfig: Record<string, { label: string; class: string }> = {
    "in-progress": { label: "Active", class: "gradient-primary text-primary-foreground border-0" },
    upcoming: { label: "Published", class: "bg-success/10 text-success border-success/30" },
    completed: { label: "Ended", class: "bg-secondary/10 text-secondary border-secondary/30" },
    archived: { label: "Archived", class: "bg-muted text-muted-foreground border-border" },
  };

  const filteredExams = exams.filter((exam) => {
    const matchesSearch =
      exam.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      exam.courseCode.toLowerCase().includes(searchQuery.toLowerCase());
    if (activeTab === "all") return matchesSearch;
    return matchesSearch && exam.status === activeTab;
  });

  const handleEditSave = (exam: Exam) => {
    dispatch(updateExam(exam));
    toast({ title: "Exam updated", description: `"${exam.title}" has been saved.` });
  };

  const handleDelete = () => {
    if (deleteId) {
      const exam = exams.find((e) => e.id === deleteId);
      dispatch(deleteExam(deleteId));
      toast({ title: "Exam deleted", description: `"${exam?.title}" has been removed.` });
      setDeleteId(null);
    }
  };

  const handleDuplicate = (id: string) => {
    dispatch(duplicateExam(id));
    toast({ title: "Exam duplicated", description: "A copy has been created." });
  };

  const handleArchive = (id: string) => {
    dispatch(archiveExam(id));
    toast({ title: "Exam archived" });
  };

  // Compute student counts from attempts
  const getStudentCount = (examId: string) => examAttempts.filter((a) => a.examId === examId).length;
  const getAvgScore = (examId: string) => {
    const attempts = examAttempts.filter((a) => a.examId === examId);
    if (attempts.length === 0) return 0;
    return Math.round(attempts.reduce((sum, a) => sum + (a.score / a.totalScore) * 100, 0) / attempts.length);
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
            <h1 className="text-2xl font-bold text-foreground">Exam Management</h1>
            <p className="text-muted-foreground">Create, manage, and monitor all your examinations</p>
          </div>
          <Button className="gradient-primary text-primary-foreground border-0 shadow-lg shadow-primary/20" onClick={() => navigate("/instructor/exams/new")}>
            <Plus className="h-4 w-4 mr-2" /> Create Exam
          </Button>
        </motion.div>

        <motion.div variants={fadeInUp} className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total Exams", value: exams.length, icon: FileText, color: "text-primary" },
            { label: "Active Now", value: exams.filter((e) => e.status === "in-progress").length, icon: Play, color: "text-accent" },
            { label: "Avg. Score", value: examAttempts.length > 0 ? Math.round(examAttempts.reduce((s, a) => s + (a.score / a.totalScore) * 100, 0) / examAttempts.length) : 0, icon: TrendingUp, color: "text-success", suffix: "%" },
            { label: "Total Students", value: new Set(examAttempts.map((a) => a.studentId)).size, icon: Users, color: "text-secondary" },
          ].map((stat, i) => (
            <Card key={i} className="card-premium border-0">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center shrink-0">
                  <stat.icon className={`h-5 w-5 ${stat.color}`} />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground">{stat.value}{stat.suffix || ""}</p>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </motion.div>

        <motion.div variants={fadeInUp}>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="bg-muted/60 h-10">
                <TabsTrigger value="all" className="data-[state=active]:bg-card text-xs">All</TabsTrigger>
                <TabsTrigger value="in-progress" className="data-[state=active]:bg-card text-xs">Active</TabsTrigger>
                <TabsTrigger value="upcoming" className="data-[state=active]:bg-card text-xs">Published</TabsTrigger>
                <TabsTrigger value="completed" className="data-[state=active]:bg-card text-xs">Ended</TabsTrigger>
                <TabsTrigger value="archived" className="data-[state=active]:bg-card text-xs">Archived</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search exams..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 h-9" />
            </div>
          </div>

          <Card className="card-premium border-0">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-4 px-5 font-medium text-muted-foreground">Exam</th>
                      <th className="text-left py-4 px-5 font-medium text-muted-foreground hidden md:table-cell">Course</th>
                      <th className="text-left py-4 px-5 font-medium text-muted-foreground">Status</th>
                      <th className="text-left py-4 px-5 font-medium text-muted-foreground hidden lg:table-cell">Students</th>
                      <th className="text-left py-4 px-5 font-medium text-muted-foreground hidden lg:table-cell">Avg Score</th>
                      <th className="text-left py-4 px-5 font-medium text-muted-foreground hidden md:table-cell">Date</th>
                      <th className="text-right py-4 px-5 font-medium text-muted-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredExams.map((exam, i) => {
                      const status = statusConfig[exam.status] || statusConfig.archived;
                      const studentCount = getStudentCount(exam.id);
                      const avgScore = getAvgScore(exam.id);
                      return (
                        <motion.tr
                          key={exam.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.04 }}
                          className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors group"
                        >
                          <td className="py-4 px-5">
                            <div>
                              <p className="font-medium text-foreground">{exam.title}</p>
                              <p className="text-xs text-muted-foreground mt-0.5 hidden sm:block">{exam.description}</p>
                            </div>
                          </td>
                          <td className="py-4 px-5 hidden md:table-cell">
                            <code className="text-xs font-mono text-muted-foreground bg-muted px-2 py-1 rounded">{exam.courseCode}</code>
                          </td>
                          <td className="py-4 px-5">
                            <Badge variant="outline" className={status.class}>{status.label}</Badge>
                          </td>
                          <td className="py-4 px-5 hidden lg:table-cell">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                              <Users className="h-3.5 w-3.5" /><span>{studentCount}</span>
                            </div>
                          </td>
                          <td className="py-4 px-5 hidden lg:table-cell">
                            {avgScore > 0 ? (
                              <span className={`font-medium ${avgScore >= 70 ? "text-success" : "text-accent"}`}>{avgScore}%</span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-4 px-5 text-muted-foreground hidden md:table-cell">
                            {new Date(exam.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          </td>
                          <td className="py-4 px-5 text-right">
                            <div className="flex items-center justify-end gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                              <Button variant="ghost" size="icon" className="h-8 w-8" title="Edit" onClick={() => { setEditExam(exam); setEditOpen(true); }}>
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8" title="Duplicate" onClick={() => handleDuplicate(exam.id)}>
                                <Copy className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8" title="Archive" onClick={() => handleArchive(exam.id)}>
                                <Archive className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" title="Delete" onClick={() => setDeleteId(exam.id)}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {filteredExams.length === 0 && (
                <div className="p-12 text-center">
                  <FileText className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                  <h3 className="font-semibold text-foreground mb-1">No exams found</h3>
                  <p className="text-sm text-muted-foreground">Try adjusting your search or create a new exam</p>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>

      <ExamEditDialog open={editOpen} onOpenChange={setEditOpen} exam={editExam} onSave={handleEditSave} />
      <DeleteConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Delete Exam"
        description="This will permanently delete this exam and all its questions. This cannot be undone."
        onConfirm={handleDelete}
      />
    </DashboardLayout>
  );
};

export default InstructorExams;
