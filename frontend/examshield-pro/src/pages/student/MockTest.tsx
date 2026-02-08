import { useState, useCallback, useEffect } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  BookOpen,
  Clock,
  Sparkles,
  Loader2,
  Play,
  Award,
  FileText,
  ChevronRight,
} from "lucide-react";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { useNavigate } from "react-router-dom";
import { useExamNavigation } from "@/hooks/useExamNavigation";
import { useToast } from "@/hooks/use-toast";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import * as api from "@/lib/api";
import type { MockTestListItem } from "@/lib/api";

const MockTest = () => {
  const { accessToken } = useAppSelector((s) => s.auth);
  const navigate = useNavigate();
  const { navigateToExam } = useExamNavigation();
  const { toast } = useToast();

  const [subject, setSubject] = useState("");
  const [materials, setMaterials] = useState("");
  const [questionCount, setQuestionCount] = useState(10);
  const [generating, setGenerating] = useState(false);
  const [list, setList] = useState<MockTestListItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const fetchList = useCallback(async () => {
    const token = typeof accessToken === "string" ? accessToken.trim() : "";
    if (!token) {
      setLoadingList(false);
      return;
    }
    try {
      const data = await api.listMyMockTests(token);
      setList(data);
    } catch {
      setList([]);
    } finally {
      setLoadingList(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  const handleGenerate = async () => {
    const sub = subject.trim();
    if (!sub) {
      toast({
        title: "Subject required",
        description: "Enter a subject or topic for the mock test.",
        variant: "destructive",
      });
      return;
    }
    const token = typeof accessToken === "string" ? accessToken.trim() : "";
    if (!token) {
      toast({ title: "Sign in required", variant: "destructive" });
      return;
    }
    setGenerating(true);
    try {
      const { exam } = await api.createMockTest(token, {
        subject: sub,
        materials: materials.trim() || undefined,
        questionCount: Math.min(25, Math.max(5, questionCount)),
      });
      toast({
        title: "Mock test ready",
        description: `${exam.questionCount} questions generated. You can start when ready.`,
      });
      setSubject("");
      setMaterials("");
      setQuestionCount(10);
      await fetchList();
      // Optionally navigate to the new exam
      navigateToExam(exam.id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to generate mock test";
      toast({
        title: "Generation failed",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <DashboardLayout>
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="space-y-8 max-w-4xl mx-auto"
      >
        <motion.div variants={fadeInUp}>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Sparkles className="h-7 w-7 text-primary" />
            Mock Test
          </h1>
          <p className="text-muted-foreground mt-1">
            Enter a subject or paste study materials. Gemini will build a practice test; you can attempt it and see your result.
          </p>
        </motion.div>

        {/* Create form */}
        <motion.div variants={fadeInUp}>
          <Card className="card-premium border-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Create a new mock test
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="subject">Subject / topic *</Label>
                <Input
                  id="subject"
                  placeholder="e.g. Data Structures, React Hooks, World History"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  disabled={generating}
                  className="max-w-md"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="materials">Study materials (optional)</Label>
                <Textarea
                  id="materials"
                  placeholder="Paste notes, textbook excerpts, or key points. Questions will be based on this if provided."
                  value={materials}
                  onChange={(e) => setMaterials(e.target.value)}
                  disabled={generating}
                  rows={5}
                  className="resize-none"
                />
              </div>
              <div className="space-y-2 max-w-[140px]">
                <Label htmlFor="count">Number of questions</Label>
                <Input
                  id="count"
                  type="number"
                  min={5}
                  max={25}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value) || 10)}
                  disabled={generating}
                />
              </div>
              <Button
                onClick={handleGenerate}
                disabled={generating}
                className="gap-2"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate test
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </motion.div>

        {/* My mock tests */}
        <motion.div variants={fadeInUp}>
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            My mock tests
          </h2>
          {loadingList ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : list.length === 0 ? (
            <Card className="card-premium border-0">
              <CardContent className="p-8 text-center text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-3 opacity-50" />
                <p>No mock tests yet. Create one above.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {list.map((mock) => (
                <Card
                  key={mock.id}
                  className="card-premium border-0 hover:border-border/50 transition-colors"
                >
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base line-clamp-2">{mock.title}</CardTitle>
                    {mock.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2">{mock.description}</p>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {mock.durationMinutes} min
                      </span>
                      <span className="flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5" /> {mock.questionCount} Q
                      </span>
                    </div>
                    {mock.latestAttempt != null && (
                      <div className="flex items-center gap-2 text-sm">
                        <Award className="h-4 w-4 text-accent" />
                        <span>
                          Last score:{" "}
                          {mock.latestAttempt.maxScore != null && mock.latestAttempt.maxScore > 0 && mock.latestAttempt.score != null
                            ? `${mock.latestAttempt.score}/${mock.latestAttempt.maxScore}`
                            : "—"}
                          {mock.latestAttempt.percentage != null && ` (${Math.round(Number(mock.latestAttempt.percentage))}%)`}
                        </span>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        size="sm"
                        className="gap-1"
                        onClick={() => navigateToExam(mock.id)}
                      >
                        <Play className="h-3.5 w-3.5" />
                        Take test
                      </Button>
                      {mock.latestAttempt != null && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1"
                          onClick={() => navigate(`/student/results`)}
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                          View results
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default MockTest;
