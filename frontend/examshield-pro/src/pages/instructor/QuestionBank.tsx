import { useState } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search, Plus, Edit, Trash2, BookOpen,
  FileText, Filter, Copy, BarChart3,
} from "lucide-react";
import { useAppSelector, useAppDispatch } from "@/hooks/useAppDispatch";
import { addQuestion, updateQuestion, deleteQuestion, duplicateQuestion } from "@/store/slices/dataSlice";
import { QuestionDialog } from "@/components/instructor/QuestionDialog";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { type Question } from "@/data/mockData";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";

const QuestionBank = () => {
  const dispatch = useAppDispatch();
  const { questions } = useAppSelector((s) => s.data);

  const [searchQuery, setSearchQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filteredQuestions = questions.filter((q) => {
    const matchesSearch = q.text.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDifficulty = difficultyFilter === "all" || q.difficulty === difficultyFilter;
    return matchesSearch && matchesDifficulty;
  });

  const difficultyColor = {
    easy: "bg-success/10 text-success border-success/30",
    medium: "bg-accent/10 text-accent border-accent/30",
    hard: "bg-destructive/10 text-destructive border-destructive/30",
  };

  const typeIcon = { mcq: "MCQ", essay: "Essay", "true-false": "T/F" };

  const handleSave = (question: Question) => {
    if (editingQuestion) {
      dispatch(updateQuestion(question));
      toast({ title: "Question updated" });
    } else {
      dispatch(addQuestion(question));
      toast({ title: "Question added", description: "New question has been added to the bank." });
    }
    setEditingQuestion(null);
  };

  const handleDelete = () => {
    if (deleteId) {
      dispatch(deleteQuestion(deleteId));
      toast({ title: "Question deleted" });
      setDeleteId(null);
    }
  };

  const handleDuplicate = (id: string) => {
    dispatch(duplicateQuestion(id));
    toast({ title: "Question duplicated" });
  };

  const handleEdit = (q: Question) => {
    setEditingQuestion(q);
    setDialogOpen(true);
  };

  const handleAddNew = () => {
    setEditingQuestion(null);
    setDialogOpen(true);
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
            <h1 className="text-2xl font-bold text-foreground">Question Bank</h1>
            <p className="text-muted-foreground">Manage and organize your exam questions</p>
          </div>
          <Button className="gradient-primary text-primary-foreground border-0 shadow-lg shadow-primary/20" onClick={handleAddNew}>
            <Plus className="h-4 w-4 mr-2" /> Add Question
          </Button>
        </motion.div>

        <motion.div variants={fadeInUp} className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total Questions", value: questions.length, icon: BookOpen, color: "text-primary" },
            { label: "Easy", value: questions.filter((q) => q.difficulty === "easy").length, icon: FileText, color: "text-success" },
            { label: "Medium", value: questions.filter((q) => q.difficulty === "medium").length, icon: BarChart3, color: "text-accent" },
            { label: "Hard", value: questions.filter((q) => q.difficulty === "hard").length, icon: Filter, color: "text-destructive" },
          ].map((stat, i) => (
            <Card key={i} className="card-premium border-0">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center shrink-0">
                  <stat.icon className={`h-5 w-5 ${stat.color}`} />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground">{stat.value}</p>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </motion.div>

        <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <Tabs value={difficultyFilter} onValueChange={setDifficultyFilter}>
            <TabsList className="bg-muted/60 h-10">
              <TabsTrigger value="all" className="data-[state=active]:bg-card text-xs">All</TabsTrigger>
              <TabsTrigger value="easy" className="data-[state=active]:bg-card text-xs">Easy</TabsTrigger>
              <TabsTrigger value="medium" className="data-[state=active]:bg-card text-xs">Medium</TabsTrigger>
              <TabsTrigger value="hard" className="data-[state=active]:bg-card text-xs">Hard</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search questions..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 h-9" />
          </div>
        </motion.div>

        <motion.div variants={fadeInUp}>
          {filteredQuestions.length === 0 ? (
            <Card className="card-premium border-0">
              <CardContent className="p-12 text-center">
                <BookOpen className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="font-semibold text-foreground mb-1">No questions found</h3>
                <p className="text-sm text-muted-foreground">Try adjusting your search or add a new question</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredQuestions.map((q, i) => (
                <motion.div
                  key={q.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                >
                  <Card className="hover-lift card-premium border-0 h-full">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <p className="text-sm text-foreground line-clamp-3 flex-1">{q.text}</p>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button variant="ghost" size="icon" className="h-7 w-7" title="Edit" onClick={() => handleEdit(q)}>
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7" title="Duplicate" onClick={() => handleDuplicate(q.id)}>
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" title="Delete" onClick={() => setDeleteId(q.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      {q.options && (
                        <div className="space-y-1 mb-3">
                          {q.options.map((opt, j) => (
                            <div
                              key={j}
                              className={`text-xs px-3 py-1.5 rounded-lg ${
                                j === q.correctAnswer ? "bg-success/10 text-success font-medium" : "bg-muted/50 text-muted-foreground"
                              }`}
                            >
                              {String.fromCharCode(65 + j)}. {opt}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className={`text-xs ${difficultyColor[q.difficulty]}`}>{q.difficulty}</Badge>
                          <Badge variant="outline" className="text-xs">{typeIcon[q.type]}</Badge>
                          <span className="text-xs text-muted-foreground">{q.points} pts</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </motion.div>

      <QuestionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        question={editingQuestion}
        onSave={handleSave}
      />
      <DeleteConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Delete Question"
        description="This will permanently remove this question. It may also affect exams that use it."
        onConfirm={handleDelete}
      />
    </DashboardLayout>
  );
};

export default QuestionBank;
