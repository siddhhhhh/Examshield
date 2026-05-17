import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import {
  ChevronRight, ChevronLeft, Check, FileText, Settings,
  BookOpen, Eye, Clock, AlertCircle, Sparkles, Loader2,
} from "lucide-react";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { useNavigate } from "react-router-dom";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";
import type { ApiQuestion, ApiQuestionBank } from "@/lib/api";
import * as api from "@/lib/api";

const steps = [
  { id: 1, label: "Basic Info", icon: FileText },
  { id: 2, label: "Questions", icon: BookOpen },
  { id: 3, label: "Settings", icon: Settings },
  { id: 4, label: "Review", icon: Eye },
];

function difficultyLabel(level: number | null): "easy" | "medium" | "hard" {
  if (level == null) return "medium";
  if (level <= 1) return "easy";
  if (level >= 3) return "hard";
  return "medium";
}

const ExamBuilder = () => {
  const navigate = useNavigate();
  const accessToken = useAppSelector((s) => s.auth.accessToken);

  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    courseCode: "",
    duration: 60,
    date: "",
    selectedQuestions: [] as string[],
    questionSelectionMode: "manual" as "manual" | "byDifficulty",
    difficultyCounts: { easy: 0, medium: 0, hard: 0 },
    questionBankIdForPool: "",
    randomizeQuestions: true,
    randomizeOptions: true,
    allowReview: false,
    gracePeriod: 5,
    // CAT / IRT (defaults preserve fixed-mode behaviour).
    deliveryMode: "fixed" as "fixed" | "random_pool" | "adaptive",
    adaptiveMin: 5,
    adaptiveMax: 25,
    adaptiveTargetSE: 0.3,
    adaptiveStartDifficulty: 0,
  });

  const [questionBanks, setQuestionBanks] = useState<ApiQuestionBank[]>([]);
  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [apiQuestions, setApiQuestions] = useState<ApiQuestion[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const progress = (currentStep / steps.length) * 100;

  const fetchBanks = useCallback(async () => {
    if (!accessToken) return;
    try {
      const list = await api.listQuestionBanks(accessToken);
      setQuestionBanks(list);
    } catch {
      setQuestionBanks([]);
    }
  }, [accessToken]);

  const fetchQuestions = useCallback(async () => {
    if (!accessToken) return;
    setQuestionsLoading(true);
    try {
      if (selectedBankId) {
        const res = await api.listQuestionsInBank(accessToken, selectedBankId, { limit: 100 });
        setApiQuestions(res.questions);
      } else {
        const res = await api.listQuestions(accessToken, { limit: 100 });
        setApiQuestions(res.questions);
      }
    } catch {
      setApiQuestions([]);
    } finally {
      setQuestionsLoading(false);
    }
  }, [accessToken, selectedBankId]);

  useEffect(() => {
    void fetchBanks();
  }, [fetchBanks]);

  useEffect(() => {
    if (currentStep === 2) void fetchQuestions();
  }, [currentStep, fetchQuestions]);

  // When in by-difficulty mode with a bank selected, ensure we load that bank's questions for available counts
  useEffect(() => {
    if (currentStep === 2 && formData.questionSelectionMode === "byDifficulty" && formData.questionBankIdForPool && selectedBankId !== formData.questionBankIdForPool) {
      setSelectedBankId(formData.questionBankIdForPool);
    }
  }, [currentStep, formData.questionSelectionMode, formData.questionBankIdForPool, selectedBankId]);

  const toggleQuestion = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      selectedQuestions: prev.selectedQuestions.includes(id)
        ? prev.selectedQuestions.filter((q) => q !== id)
        : [...prev.selectedQuestions, id],
    }));
  };

  const difficultyColor: Record<string, string> = {
    easy: "bg-success/10 text-success border-success/30",
    medium: "bg-accent/10 text-accent border-accent/30",
    hard: "bg-destructive/10 text-destructive border-destructive/30",
  };

  const allQuestions: { id: string; text: string; difficulty: "easy" | "medium" | "hard"; type: string; points: number }[] = apiQuestions.map((q) => ({
    id: q.id,
    text: q.questionText,
    difficulty: difficultyLabel(q.difficultyLevel),
    type: q.questionType,
    points: Number(q.points),
  }));

  const difficultyCount = {
    easy: allQuestions.filter((q) => formData.selectedQuestions.includes(q.id) && q.difficulty === "easy").length,
    medium: allQuestions.filter((q) => formData.selectedQuestions.includes(q.id) && q.difficulty === "medium").length,
    hard: allQuestions.filter((q) => formData.selectedQuestions.includes(q.id) && q.difficulty === "hard").length,
  };
  const availableByDifficulty = {
    easy: allQuestions.filter((q) => q.difficulty === "easy").length,
    medium: allQuestions.filter((q) => q.difficulty === "medium").length,
    hard: allQuestions.filter((q) => q.difficulty === "hard").length,
  };
  const totalSelected =
    formData.questionSelectionMode === "byDifficulty"
      ? formData.difficultyCounts.easy + formData.difficultyCounts.medium + formData.difficultyCounts.hard
      : formData.selectedQuestions.length;

  const handlePublish = async () => {
    if (!accessToken) {
      toast({ title: "Sign in required", variant: "destructive" });
      return;
    }
    const byDifficulty = formData.questionSelectionMode === "byDifficulty";
    if (byDifficulty) {
      if (!formData.questionBankIdForPool) {
        toast({ title: "Select a question bank", description: "Required when choosing questions by difficulty.", variant: "destructive" });
        return;
      }
      const total = formData.difficultyCounts.easy + formData.difficultyCounts.medium + formData.difficultyCounts.hard;
      if (total <= 0) {
        toast({ title: "Set question counts", description: "Enter at least one question per difficulty level.", variant: "destructive" });
        return;
      }
      if (
        formData.difficultyCounts.easy > availableByDifficulty.easy ||
        formData.difficultyCounts.medium > availableByDifficulty.medium ||
        formData.difficultyCounts.hard > availableByDifficulty.hard
      ) {
        toast({
          title: "Not enough questions",
          description: "Requested counts exceed available questions in the bank for one or more difficulty levels.",
          variant: "destructive",
        });
        return;
      }
    } else if (formData.selectedQuestions.length === 0) {
      toast({ title: "Select questions", description: "Select at least one question or use “By difficulty” mode.", variant: "destructive" });
      return;
    }
    const startTime = formData.date ? new Date(formData.date).toISOString() : new Date().toISOString();
    const endTime = new Date(new Date(startTime).getTime() + formData.duration * 60 * 1000).toISOString();
    setPublishing(true);
    try {
      const settings: Record<string, unknown> = { courseCode: formData.courseCode || undefined };
      if (byDifficulty) {
        settings.questionSelection = "byDifficulty";
        settings.questionBankId = formData.questionBankIdForPool;
        settings.difficultyCounts = formData.difficultyCounts;
      }
      const created = await api.createExam(accessToken, {
        title: formData.title || "Untitled Exam",
        description: formData.description || undefined,
        durationMinutes: formData.duration,
        startTime,
        endTime,
        gracePeriodMinutes: formData.gracePeriod,
        randomizeQuestions: formData.randomizeQuestions,
        randomizeOptions: formData.randomizeOptions,
        settings,
        deliveryMode: formData.deliveryMode,
        adaptiveConfig: formData.deliveryMode === "adaptive" ? {
          minQuestions: formData.adaptiveMin,
          maxQuestions: formData.adaptiveMax,
          targetStandardError: formData.adaptiveTargetSE,
          startDifficulty: formData.adaptiveStartDifficulty,
        } : undefined,
      });
      if (byDifficulty) {
        await api.updateExam(accessToken, created.id, { isPublished: true });
        toast({
          title: "Exam created and published",
          description: `"${created.title}" with ${totalSelected} question${totalSelected !== 1 ? "s" : ""} (by difficulty) has been created and published. Students get the same difficulty mix in a different order.`,
        });
      } else if (formData.selectedQuestions.length > 0) {
        await api.attachExamQuestions(
          accessToken,
          created.id,
          formData.selectedQuestions.map((questionId, i) => ({ questionId, orderIndex: i }))
        );
        await api.updateExam(accessToken, created.id, { isPublished: true });
        toast({
          title: "Exam created and published",
          description: `"${created.title}" with ${totalSelected} question${totalSelected !== 1 ? "s" : ""} has been created and published. Students can now see it.`,
        });
      } else {
        toast({
          title: "Exam created (not published)",
          description: `"${created.title}" has been created. Add questions and publish it for students to see it.`,
          variant: "default",
        });
      }
      navigate("/instructor/exams");
    } catch (e) {
      toast({
        title: "Failed to create exam",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <DashboardLayout>
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="space-y-6 max-w-4xl mx-auto"
      >
        <motion.div variants={fadeInUp} className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Create New Exam</h1>
            <p className="text-muted-foreground">Set up your examination in 4 easy steps</p>
          </div>
          <Button variant="outline" onClick={() => navigate("/instructor/exams")}>Cancel</Button>
        </motion.div>

        {/* Progress Stepper */}
        <motion.div variants={fadeInUp}>
          <div className="flex items-center justify-between mb-3">
            {steps.map((step, i) => (
              <div key={step.id} className="flex items-center flex-1">
                <div className="flex flex-col items-center">
                  <motion.div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-medium transition-all ${
                      step.id < currentStep
                        ? "gradient-primary text-primary-foreground"
                        : step.id === currentStep
                          ? "bg-secondary text-secondary-foreground shadow-lg"
                          : "bg-muted text-muted-foreground"
                    }`}
                    animate={step.id === currentStep ? { scale: [1, 1.05, 1] } : {}}
                    transition={{ repeat: Infinity, duration: 2 }}
                  >
                    {step.id < currentStep ? <Check className="h-4 w-4" /> : <step.icon className="h-4 w-4" />}
                  </motion.div>
                  <span className={`text-xs mt-1.5 hidden sm:block ${
                    step.id <= currentStep ? "text-foreground font-medium" : "text-muted-foreground"
                  }`}>{step.label}</span>
                </div>
                {i < steps.length - 1 && (
                  <div className={`flex-1 h-0.5 mx-2 rounded-full transition-colors ${
                    step.id < currentStep ? "bg-primary" : "bg-muted"
                  }`} />
                )}
              </div>
            ))}
          </div>
          <Progress value={progress} className="h-1" />
        </motion.div>

        {/* Step Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.3 }}
          >
            {currentStep === 1 && (
              <Card className="card-premium border-0">
                <CardHeader><CardTitle className="text-lg">Basic Information</CardTitle></CardHeader>
                <CardContent className="space-y-5">
                  <div>
                    <Label htmlFor="title">Exam Title</Label>
                    <Input id="title" placeholder="e.g., Advanced Data Structures Final" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="mt-1.5 h-11" />
                  </div>
                  <div>
                    <Label htmlFor="description">Description</Label>
                    <textarea id="description" placeholder="Describe the exam scope and topics covered..." value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="mt-1.5 w-full h-24 px-3 py-2 bg-background border border-input rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="courseCode">Course Code</Label>
                      <Input id="courseCode" placeholder="e.g., CS301" value={formData.courseCode} onChange={(e) => setFormData({ ...formData, courseCode: e.target.value })} className="mt-1.5" />
                    </div>
                    <div>
                      <Label htmlFor="duration">Duration (minutes)</Label>
                      <Input id="duration" type="number" min={10} max={300} value={formData.duration} onChange={(e) => setFormData({ ...formData, duration: Number(e.target.value) })} className="mt-1.5" />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="date">Exam Date & Time</Label>
                    <Input id="date" type="datetime-local" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className="mt-1.5" />
                  </div>
                </CardContent>
              </Card>
            )}

            {currentStep === 2 && (
              <div className="space-y-4">
                <Card className="card-premium border-0">
                  <CardHeader><CardTitle className="text-lg">How to choose questions</CardTitle></CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex gap-4">
                      <button
                        type="button"
                        onClick={() => setFormData((p) => ({ ...p, questionSelectionMode: "byDifficulty" }))}
                        className={`flex-1 p-4 rounded-xl border text-left transition-all ${
                          formData.questionSelectionMode === "byDifficulty"
                            ? "border-primary bg-primary/5 shadow-sm"
                            : "border-border bg-card hover:bg-muted/50"
                        }`}
                      >
                        <p className="font-medium text-foreground">By difficulty</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Set how many easy, medium, and hard questions each student gets. The system picks questions from the bank and varies order per attempt; difficulty mix stays the same.
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData((p) => ({ ...p, questionSelectionMode: "manual" }))}
                        className={`flex-1 p-4 rounded-xl border text-left transition-all ${
                          formData.questionSelectionMode === "manual"
                            ? "border-primary bg-primary/5 shadow-sm"
                            : "border-border bg-card hover:bg-muted/50"
                        }`}
                      >
                        <p className="font-medium text-foreground">Pick specific questions</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Choose exactly which questions appear on the exam. Order can still be randomized per student.
                        </p>
                      </button>
                    </div>
                  </CardContent>
                </Card>

                {formData.questionSelectionMode === "byDifficulty" && (
                  <Card className="card-premium border-0">
                    <CardHeader><CardTitle className="text-lg">Question pool by difficulty</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                      <div>
                        <Label className="text-sm font-medium">Question bank (pool)</Label>
                        <select
                          value={formData.questionBankIdForPool}
                          onChange={(e) => {
                            const id = e.target.value;
                            setFormData((p) => ({ ...p, questionBankIdForPool: id }));
                            setSelectedBankId(id);
                          }}
                          className="mt-2 w-full max-w-md h-10 px-3 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="">Select a bank</option>
                          {questionBanks.map((b) => (
                            <option key={b.id} value={b.id}>{b.name}</option>
                          ))}
                        </select>
                        <p className="text-xs text-muted-foreground mt-1">Questions will be drawn from this bank. Each student gets the same difficulty mix in a different order.</p>
                      </div>
                      {formData.questionBankIdForPool && (
                        <div className="grid grid-cols-3 gap-4">
                          <div>
                            <Label className="text-sm flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-success" /> Easy</Label>
                            <Input
                              type="number"
                              min={0}
                              max={availableByDifficulty.easy}
                              value={formData.difficultyCounts.easy}
                              onChange={(e) => setFormData((p) => ({
                                ...p,
                                difficultyCounts: { ...p.difficultyCounts, easy: Math.max(0, parseInt(e.target.value, 10) || 0) },
                              }))}
                              className="mt-1.5"
                            />
                            <p className="text-xs text-muted-foreground mt-0.5">Available: {availableByDifficulty.easy}</p>
                          </div>
                          <div>
                            <Label className="text-sm flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-accent" /> Medium</Label>
                            <Input
                              type="number"
                              min={0}
                              max={availableByDifficulty.medium}
                              value={formData.difficultyCounts.medium}
                              onChange={(e) => setFormData((p) => ({
                                ...p,
                                difficultyCounts: { ...p.difficultyCounts, medium: Math.max(0, parseInt(e.target.value, 10) || 0) },
                              }))}
                              className="mt-1.5"
                            />
                            <p className="text-xs text-muted-foreground mt-0.5">Available: {availableByDifficulty.medium}</p>
                          </div>
                          <div>
                            <Label className="text-sm flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-destructive" /> Hard</Label>
                            <Input
                              type="number"
                              min={0}
                              max={availableByDifficulty.hard}
                              value={formData.difficultyCounts.hard}
                              onChange={(e) => setFormData((p) => ({
                                ...p,
                                difficultyCounts: { ...p.difficultyCounts, hard: Math.max(0, parseInt(e.target.value, 10) || 0) },
                              }))}
                              className="mt-1.5"
                            />
                            <p className="text-xs text-muted-foreground mt-0.5">Available: {availableByDifficulty.hard}</p>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {formData.questionSelectionMode === "manual" && accessToken && (
                  <Card className="card-premium border-0">
                    <CardContent className="p-4">
                      <Label className="text-sm font-medium">Question bank</Label>
                      <select
                        value={selectedBankId}
                        onChange={(e) => setSelectedBankId(e.target.value)}
                        className="mt-2 w-full max-w-xs h-10 px-3 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        <option value="">All questions</option>
                        {questionBanks.map((b) => (
                          <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                      </select>
                    </CardContent>
                  </Card>
                )}

                <Card className="card-premium border-0">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm font-medium text-foreground">{totalSelected} questions {formData.questionSelectionMode === "byDifficulty" ? "(by difficulty)" : "selected"}</span>
                      {formData.questionSelectionMode === "manual" && (
                        <span className="text-xs text-muted-foreground">
                          {allQuestions.reduce((sum, q) => formData.selectedQuestions.includes(q.id) ? sum + q.points : sum, 0)} total points
                        </span>
                      )}
                    </div>
                    <div className="flex h-3 rounded-full overflow-hidden bg-muted">
                      {totalSelected > 0 && (
                        <>
                          <div className="bg-success transition-all" style={{ width: `${((formData.questionSelectionMode === "byDifficulty" ? formData.difficultyCounts.easy : difficultyCount.easy) / totalSelected) * 100}%` }} />
                          <div className="bg-accent transition-all" style={{ width: `${((formData.questionSelectionMode === "byDifficulty" ? formData.difficultyCounts.medium : difficultyCount.medium) / totalSelected) * 100}%` }} />
                          <div className="bg-destructive transition-all" style={{ width: `${((formData.questionSelectionMode === "byDifficulty" ? formData.difficultyCounts.hard : difficultyCount.hard) / totalSelected) * 100}%` }} />
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-success" /> Easy: {formData.questionSelectionMode === "byDifficulty" ? formData.difficultyCounts.easy : difficultyCount.easy}</span>
                      <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-accent" /> Medium: {formData.questionSelectionMode === "byDifficulty" ? formData.difficultyCounts.medium : difficultyCount.medium}</span>
                      <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-destructive" /> Hard: {formData.questionSelectionMode === "byDifficulty" ? formData.difficultyCounts.hard : difficultyCount.hard}</span>
                    </div>
                  </CardContent>
                </Card>

                {formData.questionSelectionMode === "manual" && (
                  <Card className="card-premium border-0">
                    <CardHeader><CardTitle className="text-lg">Available Questions</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                      {questionsLoading ? (
                        <div className="flex items-center justify-center py-8">
                          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                      ) : (
                        <>
                          {allQuestions.map((q, i) => {
                            const isSelected = formData.selectedQuestions.includes(q.id);
                            return (
                              <motion.button
                                key={q.id}
                                type="button"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.03 }}
                                onClick={() => toggleQuestion(q.id)}
                                className={`w-full text-left p-4 rounded-xl border transition-all ${
                                  isSelected ? "border-primary bg-primary/5 shadow-sm" : "border-border bg-card hover:bg-muted/50"
                                }`}
                              >
                                <div className="flex items-start gap-3">
                                  <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center mt-0.5 shrink-0 transition-all ${
                                    isSelected ? "bg-primary border-primary" : "border-muted-foreground/30"
                                  }`}>
                                    {isSelected && <Check className="h-3 w-3 text-primary-foreground" />}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm text-foreground line-clamp-2">{q.text}</p>
                                    <div className="flex items-center gap-2 mt-2">
                                      <Badge variant="outline" className={`text-xs ${difficultyColor[q.difficulty]}`}>{q.difficulty}</Badge>
                                      <Badge variant="outline" className="text-xs">{q.type.replace("_", " ").toUpperCase()}</Badge>
                                      <span className="text-xs text-muted-foreground">{q.points} pts</span>
                                    </div>
                                  </div>
                                </div>
                              </motion.button>
                            );
                          })}
                          {allQuestions.length === 0 && (
                            <p className="text-sm text-muted-foreground text-center py-8">
                              {accessToken
                                ? "No questions in this bank. Create a question bank and add questions first, or choose another bank."
                                : "No questions in the bank. Add some first."}
                            </p>
                          )}
                        </>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {currentStep === 3 && (
              <Card className="card-premium border-0">
                <CardHeader><CardTitle className="text-lg">Exam Settings</CardTitle></CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50">
                    <div>
                      <p className="font-medium text-foreground">Randomize Questions</p>
                      <p className="text-sm text-muted-foreground">Shuffle question order for each student</p>
                    </div>
                    <Switch checked={formData.randomizeQuestions} onCheckedChange={(v) => setFormData({ ...formData, randomizeQuestions: v })} />
                  </div>
                  <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50">
                    <div>
                      <p className="font-medium text-foreground">Randomize Options</p>
                      <p className="text-sm text-muted-foreground">Shuffle MCQ answer options for each student</p>
                    </div>
                    <Switch checked={formData.randomizeOptions} onCheckedChange={(v) => setFormData({ ...formData, randomizeOptions: v })} />
                  </div>
                  <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50">
                    <div>
                      <p className="font-medium text-foreground">Allow Review Before Submit</p>
                      <p className="text-sm text-muted-foreground">Let students review all answers before final submission</p>
                    </div>
                    <Switch checked={formData.allowReview} onCheckedChange={(v) => setFormData({ ...formData, allowReview: v })} />
                  </div>
                  <div className="p-4 rounded-xl bg-muted/50">
                    <div className="flex items-center justify-between mb-3">
                      
                      <span className="text-sm font-medium text-foreground">{formData.gracePeriod} min</span>
                    </div>
                    
                  </div>
                  <div className="p-4 rounded-xl border border-accent/30 bg-accent/5">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 text-accent shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-foreground">Student Accommodations</p>
                        <p className="text-xs text-muted-foreground mt-1">Add extra time for students with special needs after publishing the exam.</p>
                      </div>
                    </div>
                  </div>

                  {/* Delivery mode (CAT) */}
                  <div className="p-4 rounded-xl bg-muted/50 space-y-3">
                    <div>
                      <p className="font-medium text-foreground">Delivery mode</p>
                      <p className="text-xs text-muted-foreground">How the exam serves questions to each student.</p>
                    </div>
                    <select
                      value={formData.deliveryMode}
                      onChange={(e) => setFormData({ ...formData, deliveryMode: e.target.value as "fixed" | "random_pool" | "adaptive" })}
                      className="w-full h-10 px-3 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="fixed">Fixed — all attached questions, shuffled per attempt</option>
                      <option value="adaptive">Adaptive (CAT) — IRT-driven, one question at a time</option>
                    </select>

                    {formData.deliveryMode === "adaptive" && (
                      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-3">
                        <p className="text-xs text-muted-foreground">
                          Adaptive mode requires <strong>calibrated</strong> objective questions (multiple_choice / true_false).
                          Run calibration after a cohort has finished a non-adaptive attempt to fit the (difficulty, discrimination) parameters.
                          Students will receive items one at a time and cannot go back — this is required for IRT.
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs text-muted-foreground">Min questions</label>
                            <input
                              type="number" min={1} max={100}
                              value={formData.adaptiveMin}
                              onChange={(e) => setFormData({ ...formData, adaptiveMin: Math.max(1, Number(e.target.value) || 1) })}
                              className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground">Max questions</label>
                            <input
                              type="number" min={1} max={100}
                              value={formData.adaptiveMax}
                              onChange={(e) => setFormData({ ...formData, adaptiveMax: Math.max(formData.adaptiveMin, Number(e.target.value) || 1) })}
                              className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground">Target SE (precision)</label>
                            <input
                              type="number" min={0.05} max={1} step={0.05}
                              value={formData.adaptiveTargetSE}
                              onChange={(e) => setFormData({ ...formData, adaptiveTargetSE: Math.max(0.05, Number(e.target.value) || 0.3) })}
                              className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm"
                            />
                            <p className="text-[10px] text-muted-foreground mt-1">Stop early once ability estimate is this precise. Lower = more questions.</p>
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground">Start difficulty (θ)</label>
                            <input
                              type="number" min={-3} max={3} step={0.1}
                              value={formData.adaptiveStartDifficulty}
                              onChange={(e) => setFormData({ ...formData, adaptiveStartDifficulty: Number(e.target.value) || 0 })}
                              className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm"
                            />
                            <p className="text-[10px] text-muted-foreground mt-1">0 = average. Negative = start easy, positive = start hard.</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {currentStep === 4 && (
              <div className="space-y-4">
                <Card className="card-premium border-0">
                  <CardHeader><CardTitle className="text-lg">Review & Publish</CardTitle></CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 rounded-xl bg-muted/50">
                        <p className="text-xs text-muted-foreground">Title</p>
                        <p className="font-medium text-foreground mt-1">{formData.title || "Untitled Exam"}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-muted/50">
                        <p className="text-xs text-muted-foreground">Course</p>
                        <p className="font-medium text-foreground mt-1">{formData.courseCode || "—"}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-muted/50">
                        <p className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="h-3 w-3" /> Duration</p>
                        <p className="font-medium text-foreground mt-1">{formData.duration} minutes</p>
                      </div>
                      <div className="p-4 rounded-xl bg-muted/50">
                        <p className="text-xs text-muted-foreground flex items-center gap-1"><BookOpen className="h-3 w-3" /> Questions</p>
                        <p className="font-medium text-foreground mt-1">
                          {formData.questionSelectionMode === "byDifficulty"
                            ? `${totalSelected} (by difficulty: ${formData.difficultyCounts.easy} easy, ${formData.difficultyCounts.medium} medium, ${formData.difficultyCounts.hard} hard)`
                            : `${formData.selectedQuestions.length} selected`}
                        </p>
                      </div>
                    </div>
                    {formData.description && (
                      <div className="p-4 rounded-xl bg-muted/50">
                        <p className="text-xs text-muted-foreground">Description</p>
                        <p className="text-sm text-foreground mt-1">{formData.description}</p>
                      </div>
                    )}
                    <div className="p-4 rounded-xl bg-muted/50">
                      <p className="text-xs text-muted-foreground mb-2">Settings</p>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="outline">{formData.randomizeQuestions ? "✓" : "✗"} Randomize Qs</Badge>
                        <Badge variant="outline">{formData.randomizeOptions ? "✓" : "✗"} Randomize Options</Badge>
                        <Badge variant="outline">{formData.allowReview ? "✓" : "✗"} Review</Badge>
                        <Badge variant="outline">Grace: {formData.gracePeriod}m</Badge>
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-muted/50">
                      <p className="text-xs text-muted-foreground mb-3">
                        {formData.questionSelectionMode === "byDifficulty" ? "Question selection" : "Selected Questions"}
                      </p>
                      <div className="space-y-2">
                        {formData.questionSelectionMode === "byDifficulty" ? (
                          <div className="text-sm text-foreground space-y-1">
                            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-success" /> Easy: {formData.difficultyCounts.easy}</div>
                            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-accent" /> Medium: {formData.difficultyCounts.medium}</div>
                            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-destructive" /> Hard: {formData.difficultyCounts.hard}</div>
                            <p className="text-muted-foreground text-xs mt-2">From bank: {questionBanks.find((b) => b.id === formData.questionBankIdForPool)?.name ?? "—"}. Each student gets the same mix in a different order.</p>
                          </div>
                        ) : formData.selectedQuestions.length === 0 ? (
                          <p className="text-sm text-muted-foreground italic">No questions selected</p>
                        ) : (
                          allQuestions
                            .filter((q) => formData.selectedQuestions.includes(q.id))
                            .map((q, i) => (
                              <div key={q.id} className="flex items-center gap-2 text-sm">
                                <span className="text-muted-foreground w-5 text-right">{i + 1}.</span>
                                <span className="text-foreground flex-1 truncate">{q.text}</span>
                                <Badge variant="outline" className={`text-xs ${difficultyColor[q.difficulty]}`}>{q.difficulty}</Badge>
                              </div>
                            ))
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Navigation Buttons */}
        <motion.div variants={fadeInUp} className="flex items-center justify-between">
          <Button variant="outline" onClick={() => setCurrentStep((s) => Math.max(1, s - 1))} disabled={currentStep === 1}>
            <ChevronLeft className="h-4 w-4 mr-2" /> Previous
          </Button>
          {currentStep < 4 ? (
            <Button className="gradient-primary text-primary-foreground border-0" onClick={() => setCurrentStep((s) => Math.min(4, s + 1))}>
              Next Step <ChevronRight className="h-4 w-4 ml-2" />
            </Button>
          ) : (
            <Button
              className="gradient-primary text-primary-foreground border-0 shadow-lg shadow-primary/20"
              onClick={() => void handlePublish()}
              disabled={publishing}
            >
              {publishing ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Creating...</>
              ) : (
                <><Sparkles className="h-4 w-4 mr-2" /> Create Exam</>
              )}
            </Button>
          )}
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default ExamBuilder;
