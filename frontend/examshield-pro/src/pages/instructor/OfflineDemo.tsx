/**
 * OfflineDemoPage — Judge-friendly demonstration of offline exam fault tolerance.
 *
 * Shows:
 * 1. Real-time online/offline banner
 * 2. Answer inputs that persist to IndexedDB on every keystroke
 * 3. Pending sync counter
 * 4. Refresh recovery (answers rehydrate from IndexedDB)
 * 5. Live event log showing every persistence action
 */

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Wifi, WifiOff, Shield, Database, RefreshCw, Trash2,
  CheckCircle, Clock, AlertTriangle, Info, ArrowDown,
  HardDrive, Zap, Radio, Send,
} from "lucide-react";
import { useOfflineDemo } from "@/hooks/useOfflineDemo";
import { staggerContainer, fadeInUp } from "@/lib/animations";

const OfflineDemo = () => {
  const {
    isOnline,
    isHydrating,
    answers,
    pendingSync,
    isSyncing,
    eventLog,
    lastSavedQuestion,
    updateAnswer,
    simulateSync,
    resetDemo,
    questions,
  } = useOfflineDemo();

  const [showInstructions, setShowInstructions] = useState(true);

  const answeredCount = Object.values(answers).filter((a) => a.trim().length > 0).length;
  const totalPoints = questions.reduce((sum, q) => sum + q.points, 0);
  const progress = (answeredCount / questions.length) * 100;

  if (isHydrating) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">Hydrating from IndexedDB...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="space-y-4 max-w-6xl mx-auto"
      >
        {/* ── Online/Offline Banner ────────────────────────── */}
        <AnimatePresence mode="wait">
          <motion.div
            key={isOnline ? "online" : "offline"}
            initial={{ opacity: 0, y: -20, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -20, height: 0 }}
            transition={{ type: "spring", damping: 20, stiffness: 300 }}
            className={`rounded-xl border-2 p-4 flex items-center gap-4 ${
              isOnline
                ? "bg-success/5 border-success/30"
                : "bg-destructive/5 border-destructive/30"
            }`}
          >
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
              isOnline ? "bg-success/10" : "bg-destructive/10"
            }`}>
              {isOnline ? (
                <Wifi className="h-6 w-6 text-success" />
              ) : (
                <WifiOff className="h-6 w-6 text-destructive animate-pulse" />
              )}
            </div>
            <div className="flex-1">
              <p className={`font-semibold ${isOnline ? "text-success" : "text-destructive"}`}>
                {isOnline ? "🟢 Online" : "🔴 Offline — answers saved locally"}
              </p>
              <p className="text-sm text-muted-foreground">
                {isOnline
                  ? "Connected to server. All answers are syncing in real-time."
                  : "No internet connection. All answers are being persisted to IndexedDB automatically. You can continue answering without interruption."}
              </p>
            </div>
            {!isOnline && (
              <div className="hidden sm:flex items-center gap-2">
                <Database className="h-4 w-4 text-destructive" />
                <span className="text-sm font-mono text-destructive">IndexedDB Active</span>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* ── Demo Instructions (collapsible) ────────────── */}
        <AnimatePresence>
          {showInstructions && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <Card className="card-premium border-0 bg-primary/5 border border-primary/20">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                        <Info className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-foreground mb-2">🎯 Demo Instructions for Judges</h3>
                        <ol className="space-y-1.5 text-sm text-muted-foreground list-decimal list-inside">
                          <li><strong>Start answering</strong> questions below while online</li>
                          <li><strong>Turn OFF Wi-Fi</strong> on your device — notice the red banner</li>
                          <li><strong>Continue answering</strong> — answers save to IndexedDB instantly</li>
                          <li><strong>Refresh the page</strong> (F5) while still offline</li>
                          <li><strong>Verify:</strong> All answers reappear from IndexedDB ✓</li>
                          <li><strong>Turn Wi-Fi back ON</strong> — pending answers auto-sync</li>
                        </ol>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowInstructions(false)}
                      className="text-muted-foreground shrink-0"
                    >
                      Dismiss
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Stats Row ──────────────────────────────────── */}
        <motion.div variants={fadeInUp} className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatsCard
            icon={<Database className="h-4 w-4" />}
            label="Storage"
            value="IndexedDB"
            detail="ExamShieldDB"
            color="text-primary"
            bgColor="bg-primary/10"
          />
          <StatsCard
            icon={<HardDrive className="h-4 w-4" />}
            label="Answered"
            value={`${answeredCount}/${questions.length}`}
            detail={`${totalPoints} total pts`}
            color="text-success"
            bgColor="bg-success/10"
          />
          <StatsCard
            icon={
              pendingSync > 0 ? (
                <Clock className="h-4 w-4 animate-pulse" />
              ) : (
                <CheckCircle className="h-4 w-4" />
              )
            }
            label="Pending Sync"
            value={`${pendingSync} answer${pendingSync !== 1 ? "s" : ""}`}
            detail={pendingSync === 0 ? "All synced ✓" : "Waiting for connection"}
            color={pendingSync > 0 ? "text-accent" : "text-success"}
            bgColor={pendingSync > 0 ? "bg-accent/10" : "bg-success/10"}
          />
          <StatsCard
            icon={<Radio className="h-4 w-4" />}
            label="Status"
            value={isOnline ? "Online" : "Offline"}
            detail={isOnline ? "Real-time sync" : "Local persistence"}
            color={isOnline ? "text-success" : "text-destructive"}
            bgColor={isOnline ? "bg-success/10" : "bg-destructive/10"}
          />
        </motion.div>

        {/* ── Progress Bar ───────────────────────────────── */}
        <motion.div variants={fadeInUp} className="card-premium p-4 rounded-xl border-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-foreground">Exam Progress</span>
            <span className="text-sm text-muted-foreground">{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </motion.div>

        {/* ── Main Content Grid ──────────────────────────── */}
        <motion.div variants={fadeInUp} className="grid lg:grid-cols-3 gap-4">
          {/* Questions Column */}
          <div className="lg:col-span-2 space-y-4">
            {questions.map((q, i) => {
              const currentAnswer = answers[q.id] || "";
              const isSaving = lastSavedQuestion === q.id;
              const hasAnswer = currentAnswer.trim().length > 0;

              return (
                <motion.div
                  key={q.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                >
                  <Card className="card-premium border-0 overflow-hidden">
                    {/* Save indicator strip */}
                    <AnimatePresence>
                      {isSaving && (
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          exit={{ scaleX: 0, opacity: 0 }}
                          transition={{ duration: 0.4 }}
                          className="h-0.5 bg-gradient-to-r from-primary via-success to-primary origin-left"
                        />
                      )}
                    </AnimatePresence>

                    <CardContent className="p-5">
                      <div className="flex items-start gap-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-sm font-bold transition-colors duration-300 ${
                          hasAnswer ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
                        }`}>
                          {hasAnswer ? <CheckCircle className="h-4 w-4" /> : i + 1}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <Badge variant="outline" className="text-xs capitalize">
                              {q.type === "mcq" ? "MCQ" : "Essay"}
                            </Badge>
                            <span className="text-xs text-muted-foreground">{q.points} pts</span>

                            {/* Per-question save indicator */}
                            <AnimatePresence>
                              {isSaving && (
                                <motion.div
                                  initial={{ opacity: 0, x: -10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: 10 }}
                                  className="flex items-center gap-1"
                                >
                                  <Zap className="h-3 w-3 text-success" />
                                  <span className="text-xs text-success font-medium">
                                    Saved to IndexedDB
                                  </span>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>

                          <p className="text-sm text-foreground mb-3">{q.text}</p>

                          {q.type === "mcq" && q.options ? (
                            <div className="space-y-2">
                              {q.options.map((opt, oi) => {
                                const isSelected = currentAnswer === String(oi);
                                return (
                                  <button
                                    key={oi}
                                    onClick={() => updateAnswer(q.id, String(oi))}
                                    className={`w-full text-left p-3 rounded-lg border-2 transition-all duration-200 flex items-center gap-3 text-sm ${
                                      isSelected
                                        ? "border-primary bg-primary/5"
                                        : "border-border hover:border-primary/30 bg-card"
                                    }`}
                                  >
                                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium shrink-0 transition-colors ${
                                      isSelected
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-muted text-muted-foreground"
                                    }`}>
                                      {isSelected ? <CheckCircle className="h-3.5 w-3.5" /> : String.fromCharCode(65 + oi)}
                                    </div>
                                    <span className={isSelected ? "text-foreground font-medium" : "text-muted-foreground"}>
                                      {opt}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <Textarea
                              placeholder="Type your answer here... (auto-saves to IndexedDB)"
                              value={currentAnswer}
                              onChange={(e) => updateAnswer(q.id, e.target.value)}
                              className="min-h-[100px] text-sm resize-none"
                            />
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}

            {/* Submit Button Area */}
            <Card className="card-premium border-0">
              <CardContent className="p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-sm text-muted-foreground">
                  {answeredCount === questions.length ? (
                    <span className="text-success font-medium">All questions answered ✓</span>
                  ) : (
                    <span>{questions.length - answeredCount} question{questions.length - answeredCount !== 1 ? "s" : ""} remaining</span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={resetDemo}
                    className="gap-2"
                  >
                    <Trash2 className="h-4 w-4" />
                    Reset Demo
                  </Button>
                  <Button
                    className="gradient-primary text-primary-foreground border-0 gap-2"
                    disabled={!isOnline || answeredCount === 0}
                  >
                    <Send className="h-4 w-4" />
                    {isOnline ? "Submit Exam" : "Submit (requires connection)"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Sidebar — Event Log + Sync Controls */}
          <div className="space-y-4">
            {/* Sync Control */}
            <Card className="card-premium border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <RefreshCw className={`h-4 w-4 ${isSyncing ? "animate-spin text-primary" : "text-muted-foreground"}`} />
                  Sync Status
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-2">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Pending</span>
                    <Badge
                      variant="outline"
                      className={pendingSync > 0 ? "border-accent/30 text-accent" : "border-success/30 text-success"}
                    >
                      {pendingSync} answer{pendingSync !== 1 ? "s" : ""}
                    </Badge>
                  </div>

                  {pendingSync > 0 && isOnline && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={simulateSync}
                      disabled={isSyncing}
                      className="w-full gap-2"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                      {isSyncing ? "Syncing..." : "Sync Now"}
                    </Button>
                  )}

                  {pendingSync > 0 && !isOnline && (
                    <div className="p-2 rounded-lg bg-destructive/5 border border-destructive/20">
                      <p className="text-xs text-destructive">
                        Will auto-sync when connection is restored
                      </p>
                    </div>
                  )}

                  {pendingSync === 0 && (
                    <div className="p-2 rounded-lg bg-success/5 border border-success/20">
                      <p className="text-xs text-success flex items-center gap-1.5">
                        <CheckCircle className="h-3 w-3" />
                        All answers synced
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Architecture Info */}
            <Card className="card-premium border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Shield className="h-4 w-4 text-primary" />
                  Architecture
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-2">
                <div className="space-y-2 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                    <Database className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span><strong className="text-foreground">IndexedDB</strong> = Single source of truth</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                    <ArrowDown className="h-3.5 w-3.5 text-success shrink-0" />
                    <span>React state <strong className="text-foreground">hydrated</strong> from IndexedDB on load</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                    <Zap className="h-3.5 w-3.5 text-accent shrink-0" />
                    <span>Every keystroke → <strong className="text-foreground">saveAnswer()</strong></span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                    <RefreshCw className="h-3.5 w-3.5 text-secondary shrink-0" />
                    <span>Auto-sync on <strong className="text-foreground">reconnect</strong></span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Live Event Log */}
            <Card className="card-premium border-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Radio className="h-4 w-4 text-accent animate-pulse" />
                  Live Event Log
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-2">
                <div className="space-y-1.5 max-h-[400px] overflow-y-auto">
                  <AnimatePresence mode="popLayout">
                    {eventLog.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-4">
                        Events will appear here...
                      </p>
                    ) : (
                      eventLog.map((evt) => (
                        <motion.div
                          key={evt.id}
                          initial={{ opacity: 0, x: -10, height: 0 }}
                          animate={{ opacity: 1, x: 0, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className={`flex items-start gap-2 p-2 rounded-lg text-xs border ${
                            evt.type === "success" ? "bg-success/5 border-success/20" :
                            evt.type === "warning" ? "bg-accent/5 border-accent/20" :
                            evt.type === "error" ? "bg-destructive/5 border-destructive/20" :
                            "bg-muted/50 border-border"
                          }`}
                        >
                          <div className="shrink-0 mt-0.5">
                            {evt.type === "success" && <CheckCircle className="h-3 w-3 text-success" />}
                            {evt.type === "warning" && <AlertTriangle className="h-3 w-3 text-accent" />}
                            {evt.type === "error" && <WifiOff className="h-3 w-3 text-destructive" />}
                            {evt.type === "info" && <Info className="h-3 w-3 text-muted-foreground" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-foreground leading-snug">{evt.message}</p>
                            <p className="text-muted-foreground mt-0.5 font-mono">
                              {new Date(evt.timestamp).toLocaleTimeString()}
                            </p>
                          </div>
                        </motion.div>
                      ))
                    )}
                  </AnimatePresence>
                </div>
              </CardContent>
            </Card>
          </div>
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

// ── Stats Card Component ────────────────────────────────────
function StatsCard({
  icon,
  label,
  value,
  detail,
  color,
  bgColor,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
  color: string;
  bgColor: string;
}) {
  return (
    <Card className="card-premium border-0">
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl ${bgColor} flex items-center justify-center ${color}`}>
            {icon}
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className={`text-sm font-bold ${color}`}>{value}</p>
            <p className="text-xs text-muted-foreground truncate">{detail}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default OfflineDemo;
