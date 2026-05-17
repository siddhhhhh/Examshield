// Adaptive (CAT) exam runner. One question at a time, driven by the server's IRT engine.
//
// Why a separate component?
//   The fixed-mode TakeExam.tsx is built around a static questions list with palette,
//   back/forward navigation, IndexedDB sync, and offline-first behaviour. Adaptive CAT
//   fundamentally conflicts with those: questions arrive on demand, "previous" can't
//   exist (it would break the MLE), and the server must be reachable for every step.
//   Cleanest split is a parallel runner that doesn't try to share state with the linear one.

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  Brain, Clock, Loader2, Send, Wifi, WifiOff, AlertTriangle, Activity,
} from "lucide-react";
import * as api from "@/lib/api";

interface Props {
  attemptId: string;        // Backend attempt id (must exist before this component renders)
  exam: api.ApiExam;        // Already-loaded exam metadata
  initialRemainingSeconds: number;
  onSubmitted?: () => void;
}

interface CurrentQuestion {
  id: string;
  questionText: string;
  questionType: string;
  options: string[] | null;
  points: number;
}

function asOptions(raw: unknown): string[] | null {
  if (Array.isArray(raw)) return raw.map((x) => String(x));
  return null;
}

export default function AdaptiveTakeExam({ attemptId, exam, initialRemainingSeconds, onSubmitted }: Props) {
  const navigate = useNavigate();
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const { toast } = useToast();

  const [current, setCurrent] = useState<CurrentQuestion | null>(null);
  const [answerValue, setAnswerValue] = useState<number | string | null>(null);
  const [deliveredCount, setDeliveredCount] = useState(0);
  const [theta, setTheta] = useState<number | null>(null);
  const [se, setSe] = useState<number | null>(null);
  const [loadingNext, setLoadingNext] = useState(true);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [submittingExam, setSubmittingExam] = useState(false);
  const [doneInfo, setDoneInfo] = useState<api.AdaptiveNextQuestionDone | null>(null);
  const [remaining, setRemaining] = useState(initialRemainingSeconds);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const versionRef = useRef<Record<string, number>>({});

  // Track online state — adaptive *requires* online.
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // Local timer (server is authoritative; this is just for display).
  useEffect(() => {
    const t = setInterval(() => setRemaining((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  const fetchNext = useCallback(async () => {
    if (!accessToken) return;
    setLoadingNext(true);
    try {
      const res = await api.getAdaptiveNextQuestion(accessToken, attemptId);
      if (res.done) {
        setDoneInfo(res);
        setCurrent(null);
        setTheta(res.abilityEstimate);
        setSe(res.abilityStandardError);
      } else {
        setCurrent({
          id: res.question.id,
          questionText: res.question.questionText,
          questionType: res.question.questionType,
          options: asOptions(res.question.options),
          points: Number(res.question.points ?? 1),
        });
        setAnswerValue(null);
        setDeliveredCount(res.deliveredCount);
        setTheta(res.abilityEstimate);
        setSe(res.abilityStandardError);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to load next question";
      toast({ title: "Adaptive engine error", description: msg, variant: "destructive" });
    } finally {
      setLoadingNext(false);
    }
  }, [accessToken, attemptId, toast]);

  // First load.
  useEffect(() => {
    void fetchNext();
  }, [fetchNext]);

  const submitCurrentAnswerAndAdvance = useCallback(async () => {
    if (!accessToken || !current) return;
    if (answerValue == null || answerValue === "") {
      toast({ title: "Please answer before continuing.", variant: "destructive" });
      return;
    }
    setSubmittingAnswer(true);
    try {
      const version = (versionRef.current[current.id] || 0) + 1;
      versionRef.current[current.id] = version;
      await api.saveAnswer(accessToken, attemptId, {
        questionId: current.id,
        answerData: { value: answerValue },
        answerText: typeof answerValue === "string" ? answerValue : null,
        version,
        clientTimestamp: new Date().toISOString(),
      });
      await fetchNext();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to save answer";
      toast({ title: "Could not save", description: msg, variant: "destructive" });
    } finally {
      setSubmittingAnswer(false);
    }
  }, [accessToken, attemptId, current, answerValue, toast, fetchNext]);

  const finalizeAndSubmit = useCallback(async () => {
    if (!accessToken) return;
    setSubmittingExam(true);
    try {
      await api.submitAttempt(accessToken, attemptId);
      toast({ title: "Exam submitted ✓", description: "Your responses have been recorded." });
      onSubmitted?.();
      navigate(`/exam/${exam.id}/complete`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Submit failed";
      toast({ title: "Submit failed", description: msg, variant: "destructive" });
    } finally {
      setSubmittingExam(false);
    }
  }, [accessToken, attemptId, exam.id, navigate, onSubmitted, toast]);

  // Pretty time formatting.
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const timeStr = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <div className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Brain className="h-5 w-5 text-primary shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{exam.title}</p>
              <p className="text-[11px] text-muted-foreground">Adaptive (CAT) — questions tune to your level</p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {isOnline ? (
              <Badge variant="outline" className="text-success border-success/30"><Wifi className="h-3 w-3 mr-1" /> online</Badge>
            ) : (
              <Badge variant="outline" className="text-destructive border-destructive/30 animate-pulse"><WifiOff className="h-3 w-3 mr-1" /> offline</Badge>
            )}
            <div className="flex items-center gap-1 text-sm font-medium tabular-nums text-foreground">
              <Clock className="h-4 w-4 text-muted-foreground" />
              {timeStr}
            </div>
          </div>
        </div>
      </div>

      {/* Ability + progress strip */}
      <div className="max-w-3xl mx-auto px-4 pt-4">
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 flex items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <span className="text-muted-foreground">Question</span>
            <span className="font-medium text-foreground">{doneInfo ? deliveredCount : Math.max(1, deliveredCount)}</span>
            {!doneInfo && exam.adaptiveConfig?.maxQuestions ? (
              <span className="text-muted-foreground">/ up to {exam.adaptiveConfig.maxQuestions}</span>
            ) : null}
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-muted-foreground">Ability θ̂</span>
            <span className="font-mono text-foreground">{theta != null ? theta.toFixed(2) : "—"}</span>
            <span className="text-muted-foreground">SE</span>
            <span className="font-mono text-foreground">{se != null && Number.isFinite(se) ? se.toFixed(2) : "—"}</span>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-3xl mx-auto px-4 py-6">
        {!isOnline && (
          <div className="mb-4 rounded-xl border border-destructive/30 bg-destructive/5 p-3 flex items-center gap-2 text-sm text-destructive">
            <AlertTriangle className="h-4 w-4" />
            <span>Adaptive exams require an online connection. Reconnect to continue.</span>
          </div>
        )}

        {loadingNext && !doneInfo && (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin mb-3" />
            <p className="text-sm">Estimating your level and choosing the most informative next question…</p>
          </div>
        )}

        {!loadingNext && current && (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              <Card className="card-premium border-0">
                <CardContent className="p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className="capitalize">{current.questionType.replace("_", " ")}</Badge>
                    <span className="text-xs text-muted-foreground">{current.points} pt</span>
                  </div>
                  <p className="text-base text-foreground whitespace-pre-wrap leading-relaxed">{current.questionText}</p>

                  {current.questionType === "multiple_choice" && current.options && (
                    <div className="space-y-2">
                      {current.options.map((opt, i) => (
                        <button
                          key={i}
                          onClick={() => setAnswerValue(i)}
                          className={`w-full text-left p-3 rounded-lg border transition-all ${
                            answerValue === i
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border hover:border-primary/40 hover:bg-muted/40"
                          }`}
                        >
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full border-2 mr-3 text-xs font-semibold">
                            {String.fromCharCode(65 + i)}
                          </span>
                          <span className="text-sm">{opt}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {current.questionType === "true_false" && (
                    <div className="grid grid-cols-2 gap-3">
                      {["True", "False"].map((label, i) => (
                        <button
                          key={i}
                          onClick={() => setAnswerValue(i)}
                          className={`p-3 rounded-lg border text-sm transition-all ${
                            answerValue === i
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border hover:border-primary/40 hover:bg-muted/40"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}

                  {current.questionType !== "multiple_choice" && current.questionType !== "true_false" && (
                    <Textarea
                      value={typeof answerValue === "string" ? answerValue : ""}
                      onChange={(e) => setAnswerValue(e.target.value)}
                      placeholder="Type your answer…"
                      className="min-h-[120px] text-sm"
                    />
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <p className="text-[11px] text-muted-foreground">
                      You can't return to previous questions — that's how adaptive testing works.
                    </p>
                    <Button
                      onClick={submitCurrentAnswerAndAdvance}
                      disabled={submittingAnswer || answerValue == null || answerValue === "" || !isOnline}
                      className="gradient-primary text-primary-foreground border-0"
                    >
                      {submittingAnswer ? (<><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving…</>) : (<>Next question <Send className="h-4 w-4 ml-2" /></>)}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </AnimatePresence>
        )}

        {doneInfo && (
          <Card className="card-premium border-0">
            <CardContent className="p-8 space-y-4 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <Brain className="h-6 w-6 text-primary" />
              </div>
              <p className="text-lg font-semibold text-foreground">Adaptive test complete</p>
              <p className="text-sm text-muted-foreground">
                Stopped because{" "}
                {doneInfo.reason === "precision_reached" && "the engine has enough precision on your ability estimate."}
                {doneInfo.reason === "max_questions" && "the maximum number of questions has been delivered."}
                {doneInfo.reason === "pool_exhausted" && "every available item has been delivered."}
                {doneInfo.reason === "no_items" && "no further items could be selected."}
              </p>
              <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto pt-2">
                <div className="rounded-lg bg-muted/40 p-3">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Ability θ̂</p>
                  <p className="font-mono text-lg text-foreground">{doneInfo.abilityEstimate.toFixed(2)}</p>
                </div>
                <div className="rounded-lg bg-muted/40 p-3">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">SE</p>
                  <p className="font-mono text-lg text-foreground">
                    {doneInfo.abilityStandardError != null && Number.isFinite(doneInfo.abilityStandardError)
                      ? doneInfo.abilityStandardError.toFixed(2)
                      : "—"}
                  </p>
                </div>
              </div>
              <Button
                onClick={finalizeAndSubmit}
                disabled={submittingExam || !isOnline}
                className="gradient-primary text-primary-foreground border-0 mt-3"
              >
                {submittingExam ? (<><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Submitting…</>) : (<>Submit exam <Send className="h-4 w-4 ml-2" /></>)}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
