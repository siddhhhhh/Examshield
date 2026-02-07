import { useState } from "react";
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
  BookOpen, Eye, Clock, AlertCircle, Sparkles,
} from "lucide-react";
import { useAppSelector, useAppDispatch } from "@/hooks/useAppDispatch";
import { addExam, addQuestion } from "@/store/slices/dataSlice";
import { useNavigate } from "react-router-dom";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";

const steps = [
  { id: 1, label: "Basic Info", icon: FileText },
  { id: 2, label: "Questions", icon: BookOpen },
  { id: 3, label: "Settings", icon: Settings },
  { id: 4, label: "Review", icon: Eye },
];

const ExamBuilder = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { questions: allQuestions } = useAppSelector((s) => s.data);
  const { user } = useAppSelector((s) => s.auth);

  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    courseCode: "",
    duration: 60,
    date: "",
    selectedQuestions: [] as string[],
    randomizeQuestions: true,
    randomizeOptions: true,
    allowReview: false,
    gracePeriod: 5,
  });

  const progress = (currentStep / steps.length) * 100;

  const toggleQuestion = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      selectedQuestions: prev.selectedQuestions.includes(id)
        ? prev.selectedQuestions.filter((q) => q !== id)
        : [...prev.selectedQuestions, id],
    }));
  };

  const difficultyColor = {
    easy: "bg-success/10 text-success border-success/30",
    medium: "bg-accent/10 text-accent border-accent/30",
    hard: "bg-destructive/10 text-destructive border-destructive/30",
  };

  const difficultyCount = {
    easy: allQuestions.filter((q) => formData.selectedQuestions.includes(q.id) && q.difficulty === "easy").length,
    medium: allQuestions.filter((q) => formData.selectedQuestions.includes(q.id) && q.difficulty === "medium").length,
    hard: allQuestions.filter((q) => formData.selectedQuestions.includes(q.id) && q.difficulty === "hard").length,
  };
  const totalSelected = formData.selectedQuestions.length;

  const handlePublish = () => {
    const newId = crypto.randomUUID();
    const newExam = {
      id: newId,
      title: formData.title || "Untitled Exam",
      description: formData.description,
      courseCode: formData.courseCode || "GEN100",
      duration: formData.duration,
      totalQuestions: totalSelected,
      status: "upcoming" as const,
      date: formData.date ? new Date(formData.date).toISOString() : new Date().toISOString(),
      instructorId: user?.id || "instructor-1",
    };
    dispatch(addExam(newExam));

    // Clone selected questions and link them to the new exam
    formData.selectedQuestions.forEach((qId) => {
      const original = allQuestions.find((q) => q.id === qId);
      if (original) {
        dispatch(addQuestion({
          ...original,
          id: crypto.randomUUID(),
          examId: newId,
        }));
      }
    });

    toast({
      title: "Exam published! 🎉",
      description: `"${newExam.title}" with ${totalSelected} question${totalSelected !== 1 ? "s" : ""} is now available.`,
    });
    navigate("/instructor/exams");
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
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm font-medium text-foreground">{totalSelected} questions selected</span>
                      <span className="text-xs text-muted-foreground">
                        {allQuestions.reduce((sum, q) => formData.selectedQuestions.includes(q.id) ? sum + q.points : sum, 0)} total points
                      </span>
                    </div>
                    <div className="flex h-3 rounded-full overflow-hidden bg-muted">
                      {totalSelected > 0 && (
                        <>
                          <div className="bg-success transition-all" style={{ width: `${(difficultyCount.easy / totalSelected) * 100}%` }} />
                          <div className="bg-accent transition-all" style={{ width: `${(difficultyCount.medium / totalSelected) * 100}%` }} />
                          <div className="bg-destructive transition-all" style={{ width: `${(difficultyCount.hard / totalSelected) * 100}%` }} />
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-success" /> Easy: {difficultyCount.easy}</span>
                      <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-accent" /> Medium: {difficultyCount.medium}</span>
                      <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-destructive" /> Hard: {difficultyCount.hard}</span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="card-premium border-0">
                  <CardHeader><CardTitle className="text-lg">Available Questions</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {allQuestions.map((q, i) => {
                      const isSelected = formData.selectedQuestions.includes(q.id);
                      return (
                        <motion.button
                          key={q.id}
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
                                <Badge variant="outline" className="text-xs">{q.type.toUpperCase()}</Badge>
                                <span className="text-xs text-muted-foreground">{q.points} pts</span>
                              </div>
                            </div>
                          </div>
                        </motion.button>
                      );
                    })}
                    {allQuestions.length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-8">No questions in the bank. Add some first.</p>
                    )}
                  </CardContent>
                </Card>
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
                      <div>
                        <p className="font-medium text-foreground">Grace Period</p>
                        <p className="text-sm text-muted-foreground">Extra time after timer ends for submission</p>
                      </div>
                      <span className="text-sm font-medium text-foreground">{formData.gracePeriod} min</span>
                    </div>
                    <input type="range" min={0} max={15} value={formData.gracePeriod} onChange={(e) => setFormData({ ...formData, gracePeriod: Number(e.target.value) })} className="w-full accent-primary" />
                    <div className="flex justify-between text-xs text-muted-foreground mt-1">
                      <span>0 min</span><span>15 min</span>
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
                        <p className="font-medium text-foreground mt-1">{formData.selectedQuestions.length} selected</p>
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
                      <p className="text-xs text-muted-foreground mb-3">Selected Questions</p>
                      <div className="space-y-2">
                        {formData.selectedQuestions.length === 0 ? (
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
            <Button className="gradient-primary text-primary-foreground border-0 shadow-lg shadow-primary/20" onClick={handlePublish}>
              <Sparkles className="h-4 w-4 mr-2" /> Publish Exam
            </Button>
          )}
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default ExamBuilder;
