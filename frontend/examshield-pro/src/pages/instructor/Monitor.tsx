import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Users, AlertTriangle, CheckCircle,
  WifiOff, Clock, Flag, Activity, RefreshCw,
  Radio, Loader2, Wifi,
} from "lucide-react";
import { AnimatedCounter } from "@/components/shared/AnimatedCounter";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import * as api from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { useExamMonitor } from "@/hooks/useExamMonitor";

interface StudentMonitor {
  id: string;
  name: string;
  email: string;
  avatar: string;
  status: "active" | "submitted" | "offline";
  progress: number;
  questionsAnswered: number;
  totalQuestions: number;
  lastActivity: string;
  flagged: boolean;
  attemptId: string;
  violations?: api.IntegrityViolation[];
}

const LiveMonitor = () => {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const [exams, setExams] = useState<api.ApiExam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<api.ExamAttemptForMonitoring[]>([]);
  const [totalExamQuestions, setTotalExamQuestions] = useState(0);
  const [violations, setViolations] = useState<api.IntegrityViolation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<StudentMonitor | null>(null);

  const fetchExams = useCallback(async () => {
    if (!accessToken) return;
    try {
      const list = await api.listExams(accessToken);
      const examsList = Array.isArray(list) ? list : [];
      setExams(examsList);
      if (examsList.length > 0 && !selectedExamId) {
        const now = new Date();
        const active = examsList.find((e) => {
          if (!e.isPublished) return false;
          const start = new Date(e.startTime);
          const end = new Date(e.endTime);
          return start <= now && end >= now;
        });
        if (active) setSelectedExamId(active.id);
      }
    } catch {
      toast({ title: "Failed to load exams", variant: "destructive" });
    } finally {
      if (!selectedExamId) setLoading(false);
    }
  }, [accessToken, selectedExamId]);

  const fetchData = useCallback(async () => {
    if (!accessToken || !selectedExamId) return;
    setRefreshing(true);
    try {
      const [attemptsResponse, violationsData] = await Promise.all([
        api.getExamAttempts(accessToken, selectedExamId),
        api.listViolationsForExam(accessToken, selectedExamId).catch(() => []),
      ]);
      setAttempts(attemptsResponse.attempts);
      setTotalExamQuestions(attemptsResponse.totalExamQuestions ?? 0);
      setViolations(violationsData);
    } catch (e) {
      toast({ title: "Failed to load monitoring data", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, [accessToken, selectedExamId]);

  useEffect(() => {
    void fetchExams();
  }, [fetchExams]);

  useEffect(() => {
    void fetchData();
    const interval = setInterval(() => {
      void fetchData();
    }, 10000); // Refresh every 10 seconds (fallback under live socket events)
    return () => clearInterval(interval);
  }, [fetchData]);

  // ---- Live socket layer ----
  const live = useExamMonitor(selectedExamId);

  // Merge live violations into the polled list. The polled list is authoritative for
  // already-existing rows; sockets just front-run the next 10-second tick.
  useEffect(() => {
    if (live.violations.length === 0) return;
    setViolations((prev) => {
      const known = new Set(prev.map((v) => v.id));
      const incoming = live.violations.filter((v) => !known.has(v.id));
      if (incoming.length === 0) return prev;
      // Toast only the newest one to avoid spam on initial reconnect-replay.
      const newest = incoming[0];
      if (newest && (newest.severity === "high" || newest.severity === "critical")) {
        toast({
          title: `Integrity alert — ${newest.severity}`,
          description: newest.violationType,
          variant: "destructive",
        });
      }
      return [...incoming as unknown as api.IntegrityViolation[], ...prev];
    });
  }, [live.violations]);

  // When an attempt status or connection event arrives, the cached row may be stale.
  // Cheap fix: re-pull the (small) attempts list.
  const lastAttemptCount = useRef(live.attemptUpdates.length);
  const lastConnectionCount = useRef(live.connectionEvents.length);
  useEffect(() => {
    if (live.attemptUpdates.length > lastAttemptCount.current) {
      lastAttemptCount.current = live.attemptUpdates.length;
      void fetchData();
    }
  }, [live.attemptUpdates, fetchData]);
  useEffect(() => {
    if (live.connectionEvents.length > lastConnectionCount.current) {
      lastConnectionCount.current = live.connectionEvents.length;
      void fetchData();
    }
  }, [live.connectionEvents, fetchData]);

  const activeExam = exams.find((e) => e.id === selectedExamId);

  const totalQuestions = totalExamQuestions > 0 ? totalExamQuestions : 10;
  const studentMonitors: StudentMonitor[] = attempts.map((attempt) => {
    const student = attempt.student;
    const name = `${student.firstName} ${student.lastName}`;
    const studentViolations = violations.filter((v) => v.attemptId === attempt.attemptId && !v.reviewed);
    const violationCount = studentViolations.length;
    const status: "active" | "submitted" | "offline" =
      attempt.status === "in_progress" ? "active" :
      ["submitted", "auto_submitted", "graded"].includes(attempt.status) ? "submitted" :
      "offline";
    const questionsAnswered = attempt.questionsAnswered ?? 0;
    const progress = totalQuestions > 0 ? Math.round((questionsAnswered / totalQuestions) * 100) : 0;

    return {
      id: attempt.studentId,
      name,
      email: student.email,
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`,
      status,
      progress,
      questionsAnswered,
      totalQuestions,
      lastActivity: attempt.lastCheckpointTime
        ? new Date(attempt.lastCheckpointTime).toLocaleTimeString()
        : attempt.serverStartTime
        ? new Date(attempt.serverStartTime).toLocaleTimeString()
        : "Never",
      flagged: violationCount > 0 || attempt.tamperDetected,
      attemptId: attempt.attemptId,
      violations: studentViolations,
    };
  });

  const activeCount = studentMonitors.filter((s) => s.status === "active").length;
  const submittedCount = studentMonitors.filter((s) => s.status === "submitted").length;
  const offlineCount = studentMonitors.filter((s) => s.status === "offline").length;
  const flaggedCount = studentMonitors.filter((s) => s.flagged).length;

  const statusConfig = {
    active: { label: "Active", class: "bg-success/10 text-success border-success/30", icon: Activity },
    submitted: { label: "Submitted", class: "bg-secondary/10 text-secondary border-secondary/30", icon: CheckCircle },
    offline: { label: "Offline", class: "bg-destructive/10 text-destructive border-destructive/30", icon: WifiOff },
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
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-2xl font-bold text-foreground">Live Exam Monitor</h1>
              {live.isConnected ? (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success/10" title="Realtime channel connected">
                  <Radio className="h-3 w-3 text-success animate-pulse" />
                  <span className="text-xs font-medium text-success">Live</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted" title={live.connectionError || "Realtime offline — falling back to polling"}>
                  <WifiOff className="h-3 w-3 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground">Polling</span>
                </div>
              )}
            </div>
            <p className="text-muted-foreground">
              {activeExam ? `${activeExam.title} — Real-time student monitoring` : "Select an exam to monitor"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {exams.length > 0 && (
              <select
                value={selectedExamId || ""}
                onChange={(e) => setSelectedExamId(e.target.value || null)}
                className="h-10 px-3 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Select exam...</option>
                {exams.filter((e) => e.isPublished).map((e) => (
                  <option key={e.id} value={e.id}>{e.title}</option>
                ))}
              </select>
            )}
            <Button variant="outline" className="gap-2" onClick={() => void fetchData()} disabled={refreshing}>
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>
        </motion.div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : !selectedExamId ? (
          <Card className="card-premium border-0">
            <CardContent className="p-12 text-center">
              <Activity className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">Select an exam to start monitoring</p>
            </CardContent>
          </Card>
        ) : (
          <>
            <motion.div variants={fadeInUp} className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="card-premium border-0">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center shrink-0"><Users className="h-5 w-5 text-success" /></div>
                  <div><p className="text-xl font-bold text-foreground"><AnimatedCounter to={activeCount} /></p><p className="text-xs text-muted-foreground">Active Now</p></div>
                </CardContent>
              </Card>
              <Card className="card-premium border-0">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-secondary/10 flex items-center justify-center shrink-0"><CheckCircle className="h-5 w-5 text-secondary" /></div>
                  <div><p className="text-xl font-bold text-foreground"><AnimatedCounter to={submittedCount} /></p><p className="text-xs text-muted-foreground">Submitted</p></div>
                </CardContent>
              </Card>
              <Card className="card-premium border-0">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center shrink-0"><WifiOff className="h-5 w-5 text-destructive" /></div>
                  <div><p className="text-xl font-bold text-foreground"><AnimatedCounter to={offlineCount} /></p><p className="text-xs text-muted-foreground">Offline</p></div>
                </CardContent>
              </Card>
              <Card className="card-premium border-0">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center shrink-0"><AlertTriangle className="h-5 w-5 text-accent" /></div>
                  <div><p className="text-xl font-bold text-foreground"><AnimatedCounter to={flaggedCount} /></p><p className="text-xs text-muted-foreground">Flagged</p></div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Live activity feed — newest events at top, slide in as they arrive. */}
            <motion.div variants={fadeInUp}>
              <Card className="card-premium border-0">
                <CardHeader className="flex-row items-center justify-between space-y-0">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Activity className="h-4 w-4 text-primary" />
                    Live Activity
                  </CardTitle>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {live.isConnected ? <Wifi className="h-3.5 w-3.5 text-success" /> : <WifiOff className="h-3.5 w-3.5" />}
                    <span>{live.isConnected ? "streaming" : "offline — using polled data"}</span>
                  </div>
                </CardHeader>
                <CardContent>
                  {(() => {
                    type FeedItem =
                      | { kind: "violation"; at: string; key: string; v: typeof live.violations[number] }
                      | { kind: "connection"; at: string; key: string; e: typeof live.connectionEvents[number] }
                      | { kind: "attempt"; at: string; key: string; a: typeof live.attemptUpdates[number] };
                    const feed: FeedItem[] = [
                      ...live.violations.map((v) => ({ kind: "violation" as const, at: v.createdAt, key: `v:${v.id}`, v })),
                      ...live.connectionEvents.map((e, i) => ({ kind: "connection" as const, at: e.at, key: `c:${e.attemptId}:${e.at}:${i}`, e })),
                      ...live.attemptUpdates.map((a, i) => ({ kind: "attempt" as const, at: a.at, key: `a:${a.attemptId}:${a.status}:${i}`, a })),
                    ].sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime()).slice(0, 15);

                    if (feed.length === 0) {
                      return (
                        <div className="py-6 text-center text-sm text-muted-foreground">
                          {live.isConnected ? "Waiting for events…" : "Connecting…"}
                        </div>
                      );
                    }
                    return (
                      <ul className="space-y-2">
                        <AnimatePresence initial={false}>
                          {feed.map((item) => (
                            <motion.li
                              key={item.key}
                              layout
                              initial={{ opacity: 0, y: -6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -6 }}
                              transition={{ duration: 0.2 }}
                              className="flex items-center gap-3 rounded-lg border border-border bg-background/50 px-3 py-2 text-sm"
                            >
                              {item.kind === "violation" && (
                                <>
                                  <AlertTriangle className={`h-4 w-4 shrink-0 ${
                                    item.v.severity === "critical" ? "text-destructive" :
                                    item.v.severity === "high" ? "text-accent" :
                                    "text-yellow-500"
                                  }`} />
                                  <span className="font-medium text-foreground">{item.v.violationType}</span>
                                  <Badge variant="outline" className="text-[10px] uppercase">{item.v.severity}</Badge>
                                  <span className="text-xs text-muted-foreground truncate">student {item.v.studentId.slice(0, 8)}</span>
                                </>
                              )}
                              {item.kind === "connection" && (
                                <>
                                  {item.e.eventType === "disconnect" ? (
                                    <WifiOff className="h-4 w-4 text-destructive shrink-0" />
                                  ) : (
                                    <Wifi className="h-4 w-4 text-success shrink-0" />
                                  )}
                                  <span className="font-medium text-foreground capitalize">{item.e.eventType}</span>
                                  <span className="text-xs text-muted-foreground truncate">student {item.e.studentId.slice(0, 8)}</span>
                                  {item.e.durationSeconds != null && (
                                    <Badge variant="outline" className="text-[10px]">{item.e.durationSeconds}s offline</Badge>
                                  )}
                                </>
                              )}
                              {item.kind === "attempt" && (
                                <>
                                  <CheckCircle className="h-4 w-4 text-secondary shrink-0" />
                                  <span className="font-medium text-foreground capitalize">{item.a.status.replace("_", " ")}</span>
                                  <span className="text-xs text-muted-foreground truncate">student {item.a.studentId.slice(0, 8)}</span>
                                </>
                              )}
                              <span className="ml-auto text-[11px] text-muted-foreground tabular-nums shrink-0">
                                {new Date(item.at).toLocaleTimeString()}
                              </span>
                            </motion.li>
                          ))}
                        </AnimatePresence>
                      </ul>
                    );
                  })()}
                </CardContent>
              </Card>
            </motion.div>

            <motion.div variants={fadeInUp}>
              <Card className="card-premium border-0">
                <CardHeader className="flex-row items-center justify-between space-y-0">
                  <CardTitle className="text-lg">Student Status Grid</CardTitle>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-success" /> Active</span>
                    <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-secondary" /> Submitted</span>
                    <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-destructive" /> Offline</span>
                  </div>
                </CardHeader>
                <CardContent>
                  {studentMonitors.length === 0 ? (
                    <div className="p-12 text-center">
                      <Users className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                      <p className="text-muted-foreground">No students have started this exam yet</p>
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {studentMonitors.map((student, i) => {
                        const status = statusConfig[student.status];
                        const StatusIcon = status.icon;
                        const isLiveOnline = live.onlineStudentIds.has(student.id);
                        return (
                          <motion.div
                            key={student.id}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: i * 0.06 }}
                            onClick={() => setSelectedStudent(student)}
                            className={`p-4 rounded-xl border cursor-pointer transition-all hover:shadow-md ${
                              student.flagged ? "border-accent/50 bg-accent/5" :
                              student.status === "offline" ? "border-destructive/30 bg-destructive/5" :
                              "border-border bg-card hover:bg-muted/30"
                            }`}
                          >
                            <div className="flex items-center gap-3 mb-3">
                              <div className="relative">
                                <div className={`w-10 h-10 rounded-full overflow-hidden ${isLiveOnline ? "ring-2 ring-success ring-offset-2 ring-offset-card" : ""}`}>
                                  <img src={student.avatar} alt={student.name} className="w-full h-full object-cover" />
                                </div>
                                <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-card ${
                                  isLiveOnline ? "bg-success animate-pulse" :
                                  student.status === "active" ? "bg-success" : student.status === "submitted" ? "bg-secondary" : "bg-destructive"
                                }`} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="font-medium text-foreground text-sm truncate">{student.name}</p>
                                  {student.flagged && <Flag className="h-3.5 w-3.5 text-accent shrink-0" />}
                                </div>
                                <Badge variant="outline" className={`text-xs ${status.class}`}>
                                  <StatusIcon className="h-2.5 w-2.5 mr-1" />{status.label}
                                </Badge>
                              </div>
                            </div>
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-muted-foreground">Progress</span>
                                <span className="font-medium text-foreground">{student.questionsAnswered}/{student.totalQuestions}</span>
                              </div>
                              <Progress value={student.progress} className="h-1.5" />
                              <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>{student.progress}%</span>
                                <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {student.lastActivity}</span>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>

            {selectedStudent && (
              <motion.div variants={fadeInUp} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <Card className="card-premium border-0">
                  <CardHeader className="flex-row items-center justify-between space-y-0">
                    <CardTitle className="text-lg">Student Detail — {selectedStudent.name}</CardTitle>
                    <Button variant="ghost" size="sm" onClick={() => setSelectedStudent(null)}>Close</Button>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="p-3 rounded-xl bg-muted/50 text-center"><p className="text-2xl font-bold text-foreground">{selectedStudent.questionsAnswered}</p><p className="text-xs text-muted-foreground">Answered</p></div>
                      <div className="p-3 rounded-xl bg-muted/50 text-center"><p className="text-2xl font-bold text-foreground">{selectedStudent.totalQuestions - selectedStudent.questionsAnswered}</p><p className="text-xs text-muted-foreground">Remaining</p></div>
                      <div className="p-3 rounded-xl bg-muted/50 text-center"><p className="text-2xl font-bold text-foreground">{selectedStudent.progress}%</p><p className="text-xs text-muted-foreground">Progress</p></div>
                      <div className="p-3 rounded-xl bg-muted/50 text-center"><p className="text-2xl font-bold text-foreground">{selectedStudent.lastActivity}</p><p className="text-xs text-muted-foreground">Last Activity</p></div>
                    </div>
                    {selectedStudent.flagged && selectedStudent.violations && selectedStudent.violations.length > 0 && (
                      <div className="mt-4 space-y-3">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 text-accent" />
                          <span className="text-sm font-medium text-foreground">Integrity Violations ({selectedStudent.violations.length})</span>
                        </div>
                        <div className="space-y-2">
                          {selectedStudent.violations.map((violation) => {
                            const violationTypeLabels: Record<string, string> = {
                              "tab-switch": "ALT+TAB / Tab Switch",
                              "copy-attempt": "Copy Attempt (Ctrl+C)",
                              "paste-attempt": "Paste Attempt (Ctrl+V)",
                              "fullscreen-exit-attempt": "Fullscreen Exit",
                              "fullscreen-warning-shown": "Fullscreen Warning",
                              "exam-terminated-fullscreen": "Exam Terminated (Fullscreen)",
                            };
                            const label = violationTypeLabels[violation.violationType] || violation.violationType;
                            const severityColors = {
                              critical: "border-destructive/50 bg-destructive/5 text-destructive",
                              high: "border-accent/50 bg-accent/5 text-accent",
                              medium: "border-yellow-500/50 bg-yellow-500/5 text-yellow-600",
                              low: "border-secondary/30 bg-secondary/5 text-secondary",
                            };
                            return (
                              <div
                                key={violation.id}
                                className={`p-3 rounded-lg border text-sm ${severityColors[violation.severity] || severityColors.low}`}
                              >
                                <div className="flex items-center justify-between mb-1">
                                  <span className="font-medium">{label}</span>
                                  <Badge variant="outline" className="text-xs">
                                    {violation.severity.toUpperCase()}
                                  </Badge>
                                </div>
                                <p className="text-xs opacity-80 mt-1">
                                  {typeof violation.details === "object" && violation.details !== null
                                    ? (violation.details as { message?: string }).message || JSON.stringify(violation.details)
                                    : String(violation.details)}
                                </p>
                                <p className="text-xs opacity-60 mt-1">
                                  {new Date(violation.createdAt).toLocaleString()}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {violations.filter((v) => !v.reviewed).length > 0 && (
              <motion.div variants={fadeInUp}>
                <Card className="card-premium border-0">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-accent" />
                      Integrity Alerts by Student ({violations.filter((v) => !v.reviewed).length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {studentMonitors
                      .filter((s) => s.violations && s.violations.length > 0)
                      .map((student) => (
                        <div key={student.id} className="p-4 rounded-xl border border-border">
                          <div className="flex items-center gap-3 mb-3">
                            <div className="w-10 h-10 rounded-full overflow-hidden">
                              <img src={student.avatar} alt={student.name} className="w-full h-full object-cover" />
                            </div>
                            <div>
                              <p className="font-medium text-foreground">{student.name}</p>
                              <p className="text-xs text-muted-foreground">{student.email}</p>
                            </div>
                            <Badge variant="outline" className="ml-auto">
                              {student.violations?.length} violation{student.violations && student.violations.length !== 1 ? "s" : ""}
                            </Badge>
                          </div>
                          <div className="space-y-2">
                            {student.violations?.map((violation) => {
                              const violationTypeLabels: Record<string, string> = {
                                "tab-switch": "ALT+TAB / Tab Switch",
                                "copy-attempt": "Copy Attempt (Ctrl+C)",
                                "paste-attempt": "Paste Attempt (Ctrl+V)",
                                "fullscreen-exit-attempt": "Fullscreen Exit",
                                "fullscreen-warning-shown": "Fullscreen Warning",
                                "exam-terminated-fullscreen": "Exam Terminated (Fullscreen)",
                              };
                              const label = violationTypeLabels[violation.violationType] || violation.violationType;
                              const severityColors = {
                                critical: "border-destructive/50 bg-destructive/5",
                                high: "border-accent/50 bg-accent/5",
                                medium: "border-yellow-500/50 bg-yellow-500/5",
                                low: "border-secondary/30 bg-secondary/5",
                              };
                              return (
                                <div
                                  key={violation.id}
                                  className={`p-3 rounded-lg border text-sm ${severityColors[violation.severity] || severityColors.low}`}
                                >
                                  <div className="flex items-center justify-between mb-1">
                                    <span className="font-medium text-foreground">{label}</span>
                                    <Badge
                                      variant="outline"
                                      className={`text-xs ${
                                        violation.severity === "critical"
                                          ? "border-destructive/30 text-destructive"
                                          : violation.severity === "high"
                                          ? "border-accent/30 text-accent"
                                          : "border-secondary/30 text-secondary"
                                      }`}
                                    >
                                      {violation.severity.toUpperCase()}
                                    </Badge>
                                  </div>
                                  <p className="text-xs text-muted-foreground mt-1">
                                    {typeof violation.details === "object" && violation.details !== null
                                      ? (violation.details as { message?: string }).message || JSON.stringify(violation.details)
                                      : String(violation.details)}
                                  </p>
                                  <p className="text-xs text-muted-foreground/60 mt-1">
                                    {new Date(violation.createdAt).toLocaleString()}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </>
        )}
      </motion.div>
    </DashboardLayout>
  );
};

export default LiveMonitor;
