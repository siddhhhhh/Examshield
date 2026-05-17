import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search, Plus, Edit, Trash2, BookOpen,
  FileText, Filter, Copy, BarChart3, Loader2,
} from "lucide-react";
import { useAppSelector, useAppDispatch } from "@/hooks/useAppDispatch";
import { addQuestion, updateQuestion, deleteQuestion, duplicateQuestion } from "@/store/slices/dataSlice";
import { QuestionDialog } from "@/components/instructor/QuestionDialog";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { type Question } from "@/data/mockData";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";
import type { ApiQuestion, ApiQuestionBank } from "@/lib/api";
import * as api from "@/lib/api";

const API_TYPE_TO_UI: Record<string, Question["type"]> = {
  multiple_choice: "mcq",
  true_false: "true-false",
  essay: "essay",
  short_answer: "others",
  code: "others",
};
const UI_TYPE_TO_API: Record<Question["type"], string> = {
  mcq: "multiple_choice",
  "true-false": "true_false",
  essay: "essay",
  others: "short_answer",
};
const DIFF_UI = (level: number | null): Question["difficulty"] =>
  level === 1 ? "easy" : level === 3 ? "hard" : "medium";
const DIFF_API = (d: Question["difficulty"]) => (d === "easy" ? 1 : d === "hard" ? 3 : 2);

function apiQuestionToQuestion(q: ApiQuestion, questionBankId: string): Question {
  const options = Array.isArray(q.options) ? (q.options as string[]) : [];
  return {
    id: q.id,
    examId: questionBankId,
    type: API_TYPE_TO_UI[q.questionType] ?? "others",
    text: q.questionText,
    options: options.length ? options : undefined,
    correctAnswer: typeof q.correctAnswer === "number" ? q.correctAnswer : 0,
    difficulty: DIFF_UI(q.difficultyLevel),
    points: Number(q.points),
    rubric: Array.isArray(q.rubric) ? q.rubric : undefined,
  };
}

const QuestionBank = () => {
  const dispatch = useAppDispatch();
  const accessToken = useAppSelector((s) => s.auth.accessToken);

  const [questionBanks, setQuestionBanks] = useState<ApiQuestionBank[]>([]);
  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [apiQuestions, setApiQuestions] = useState<ApiQuestion[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(true);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [newBankName, setNewBankName] = useState("");
  const [newBankDesc, setNewBankDesc] = useState("");
  const [creatingBank, setCreatingBank] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const fetchBanks = useCallback(async () => {
    if (!accessToken) {
      setLoadingBanks(false);
      return;
    }
    setLoadingBanks(true);
    try {
      const list = await api.listQuestionBanks(accessToken);
      setQuestionBanks(list);
    } catch {
      setQuestionBanks([]);
    } finally {
      setLoadingBanks(false);
    }
  }, [accessToken]);

  const fetchQuestions = useCallback(async () => {
    if (!accessToken || !selectedBankId) {
      setApiQuestions([]);
      return;
    }
    setLoadingQuestions(true);
    try {
      const res = await api.listQuestionsInBank(accessToken, selectedBankId, { limit: 100 });
      setApiQuestions(res.questions);
    } catch {
      setApiQuestions([]);
    } finally {
      setLoadingQuestions(false);
    }
  }, [accessToken, selectedBankId]);

  useEffect(() => {
    void fetchBanks();
  }, [fetchBanks]);

  useEffect(() => {
    if (questionBanks.length > 0 && (!selectedBankId || !questionBanks.some((b) => b.id === selectedBankId))) {
      setSelectedBankId(questionBanks[0].id);
    }
  }, [questionBanks, selectedBankId]);

  useEffect(() => {
    void fetchQuestions();
  }, [fetchQuestions]);

  const questions: Question[] = selectedBankId
    ? apiQuestions.map((q) => apiQuestionToQuestion(q, selectedBankId))
    : [];

  const filteredQuestions = questions.filter((q) => {
    const matchesSearch = q.text.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDifficulty = difficultyFilter === "all" || q.difficulty === difficultyFilter;
    return matchesSearch && matchesDifficulty;
  });

  const difficultyColor: Record<string, string> = {
    easy: "bg-success/10 text-success border-success/30",
    medium: "bg-accent/10 text-accent border-accent/30",
    hard: "bg-destructive/10 text-destructive border-destructive/30",
  };

  const typeIcon: Record<string, string> = { mcq: "MCQ", essay: "Essay", "true-false": "T/F", others: "Other" };

  const handleCreateBank = async () => {
    if (!accessToken || !newBankName.trim()) return;
    setCreatingBank(true);
    try {
      const bank = await api.createQuestionBank(accessToken, { name: newBankName.trim(), description: newBankDesc.trim() || undefined });
      setQuestionBanks((prev) => [bank, ...prev]);
      setSelectedBankId(bank.id);
      setNewBankName("");
      setNewBankDesc("");
      toast({ title: "Question bank created", description: `"${bank.name}" is ready. Add questions below.` });
    } catch (e) {
      toast({ title: "Failed to create bank", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setCreatingBank(false);
    }
  };

  const handleSave = async (question: Question) => {
    if (accessToken && selectedBankId) {
      try {
        if (editingQuestion?.id) {
          await api.updateQuestion(accessToken, question.id, {
            questionText: question.text,
            questionType: UI_TYPE_TO_API[question.type],
            difficultyLevel: DIFF_API(question.difficulty),
            points: question.points,
            options: question.options ?? undefined,
            correctAnswer: question.correctAnswer,
            rubric: question.rubric && question.rubric.length > 0 ? question.rubric : null,
          });
          toast({ title: "Question updated" });
        } else {
          await api.createQuestion(accessToken, {
            questionBankId: selectedBankId,
            questionText: question.text,
            questionType: UI_TYPE_TO_API[question.type],
            difficultyLevel: DIFF_API(question.difficulty),
            points: question.points,
            options: question.options ?? undefined,
            correctAnswer: question.correctAnswer,
            rubric: question.rubric && question.rubric.length > 0 ? question.rubric : null,
          });
          toast({ title: "Question added", description: "New question has been added to the bank." });
        }
        await fetchQuestions();
      } catch (e) {
        toast({ title: "Failed to save", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
        return;
      }
    } else {
      if (editingQuestion) {
        dispatch(updateQuestion(question));
        toast({ title: "Question updated" });
      } else {
        dispatch(addQuestion(question));
        toast({ title: "Question added", description: "New question has been added to the bank." });
      }
    }
    setEditingQuestion(null);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    if (accessToken) {
      try {
        await api.deleteQuestion(accessToken, deleteId);
        await fetchQuestions();
        toast({ title: "Question deleted" });
      } catch (e) {
        toast({ title: "Delete failed", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
        return;
      }
    } else {
      dispatch(deleteQuestion(deleteId));
      toast({ title: "Question deleted" });
    }
    setDeleteId(null);
  };

  const handleDuplicate = async (id: string) => {
    const q = questions.find((x) => x.id === id);
    if (!q) return;
    if (accessToken && selectedBankId) {
      try {
        await api.createQuestion(accessToken, {
          questionBankId: selectedBankId,
          questionText: `${q.text} (Copy)`,
          questionType: UI_TYPE_TO_API[q.type],
          difficultyLevel: DIFF_API(q.difficulty),
          points: q.points,
          options: q.options ?? undefined,
          correctAnswer: q.correctAnswer,
        });
        await fetchQuestions();
        toast({ title: "Question duplicated" });
      } catch (e) {
        toast({ title: "Duplicate failed", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
      }
      return;
    }
    dispatch(duplicateQuestion(id));
    toast({ title: "Question duplicated" });
  };

  const handleEdit = (q: Question) => {
    setEditingQuestion(q);
    setDialogOpen(true);
  };

  const handleAddNew = () => {
    if (accessToken && questionBanks.length > 0 && !selectedBankId) {
      toast({ title: "Select a question bank first", variant: "destructive" });
      return;
    }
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
          <Button
            className="gradient-primary text-primary-foreground border-0 shadow-lg shadow-primary/20"
            onClick={handleAddNew}
            disabled={!!(accessToken && questionBanks.length > 0 && !selectedBankId)}
          >
            <Plus className="h-4 w-4 mr-2" /> Add Question
          </Button>
        </motion.div>

        {accessToken && (
          <motion.div variants={fadeInUp} className="space-y-4">
            <Card className="card-premium border-0">
              <CardHeader><CardTitle className="text-lg">Question banks</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {loadingBanks ? (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading banks...
                  </div>
                ) : questionBanks.length === 0 ? (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">Create your first question bank to add questions.</p>
                    <div className="flex flex-wrap gap-3 items-end">
                      <div className="space-y-1">
                        <Label htmlFor="new-bank-name">Name</Label>
                        <Input
                          id="new-bank-name"
                          placeholder="e.g. CS 101 Midterm"
                          value={newBankName}
                          onChange={(e) => setNewBankName(e.target.value)}
                          className="w-56"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="new-bank-desc">Description (optional)</Label>
                        <Input
                          id="new-bank-desc"
                          placeholder="Optional description"
                          value={newBankDesc}
                          onChange={(e) => setNewBankDesc(e.target.value)}
                          className="w-56"
                        />
                      </div>
                      <Button onClick={() => void handleCreateBank()} disabled={!newBankName.trim() || creatingBank}>
                        {creatingBank ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4 mr-1" />} Create bank
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <Label className="text-sm font-medium">Current bank</Label>
                    <select
                      value={selectedBankId}
                      onChange={(e) => setSelectedBankId(e.target.value)}
                      className="h-10 px-3 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring min-w-[200px]"
                    >
                      {questionBanks.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                    <div className="flex gap-2 items-center border-l pl-3">
                      <Input
                        placeholder="New bank name"
                        value={newBankName}
                        onChange={(e) => setNewBankName(e.target.value)}
                        className="w-40"
                      />
                      <Button variant="outline" size="sm" onClick={() => void handleCreateBank()} disabled={!newBankName.trim() || creatingBank}>
                        {creatingBank ? <Loader2 className="h-4 w-4 animate-spin" /> : "New bank"}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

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
          {loadingQuestions ? (
            <Card className="card-premium border-0">
              <CardContent className="p-12 flex items-center justify-center">
                <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
              </CardContent>
            </Card>
          ) : filteredQuestions.length === 0 ? (
            <Card className="card-premium border-0">
              <CardContent className="p-12 text-center">
                <BookOpen className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="font-semibold text-foreground mb-1">No questions found</h3>
                <p className="text-sm text-muted-foreground">
                  {accessToken && selectedBankId ? "Add a question to this bank or try another bank." : "Try adjusting your search or add a new question"}
                </p>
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
