import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import {
  ClipboardList, Play, FileText, RefreshCw, WifiOff,
  Wifi, CheckCircle, Flag, Search, Download, FileDown,
  Users, ChevronRight,
  Monitor, Clipboard, ClipboardPaste, Camera, CameraOff, Video, Shield, ShieldOff, Loader2, Sparkles,
} from "lucide-react";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import * as api from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { getAuditLogsByAttempt } from "@/lib/indexedDb";

const eventConfig: Record<string, { label: string; icon: React.ElementType; color: string; bgColor: string }> = {
  session_start: { label: "Session Start", icon: Play, color: "text-success", bgColor: "bg-success/10" },
  answer_save: { label: "Answer Saved", icon: FileText, color: "text-secondary", bgColor: "bg-secondary/10" },
  session_resume: { label: "Session Resumed", icon: RefreshCw, color: "text-accent", bgColor: "bg-accent/10" },
  disconnect: { label: "Went Offline", icon: WifiOff, color: "text-destructive", bgColor: "bg-destructive/10" },
  reconnect: { label: "Back Online", icon: Wifi, color: "text-success", bgColor: "bg-success/10" },
  submit: { label: "Exam Submitted", icon: CheckCircle, color: "text-primary", bgColor: "bg-primary/10" },
  exam_submit: { label: "Exam Submitted", icon: CheckCircle, color: "text-primary", bgColor: "bg-primary/10" },
  integrity_flag: { label: "Integrity Flag", icon: Flag, color: "text-accent", bgColor: "bg-accent/10" },
  tab_switch: { label: "Tab Switch", icon: Monitor, color: "text-destructive", bgColor: "bg-destructive/10" },
  "tab-switch": { label: "Tab Switch", icon: Monitor, color: "text-destructive", bgColor: "bg-destructive/10" },
  copy_detected: { label: "Copy Attempt", icon: Clipboard, color: "text-destructive", bgColor: "bg-destructive/10" },
  "copy-attempt": { label: "Copy Attempt", icon: Clipboard, color: "text-destructive", bgColor: "bg-destructive/10" },
  paste_detected: { label: "Paste Attempt", icon: ClipboardPaste, color: "text-destructive", bgColor: "bg-destructive/10" },
  "paste-attempt": { label: "Paste Attempt", icon: ClipboardPaste, color: "text-destructive", bgColor: "bg-destructive/10" },
  camera_off: { label: "Camera Off", icon: CameraOff, color: "text-destructive", bgColor: "bg-destructive/10" },
  camera_on: { label: "Camera On", icon: Camera, color: "text-success", bgColor: "bg-success/10" },
  proctoring_start: { label: "Proctoring Started", icon: Video, color: "text-success", bgColor: "bg-success/10" },
  proctoring_denied: { label: "Proctoring Denied", icon: ShieldOff, color: "text-destructive", bgColor: "bg-destructive/10" },
  fullscreen_requested: { label: "Fullscreen Requested", icon: Monitor, color: "text-secondary", bgColor: "bg-secondary/10" },
  "fullscreen-requested": { label: "Fullscreen Requested", icon: Monitor, color: "text-secondary", bgColor: "bg-secondary/10" },
  fullscreen_entered: { label: "Fullscreen Entered", icon: Shield, color: "text-success", bgColor: "bg-success/10" },
  "fullscreen-entered": { label: "Fullscreen Entered", icon: Shield, color: "text-success", bgColor: "bg-success/10" },
  fullscreen_exit_attempt: { label: "⚠️ Fullscreen Exit", icon: ShieldOff, color: "text-destructive", bgColor: "bg-destructive/10" },
  "fullscreen-exit-attempt": { label: "⚠️ Fullscreen Exit", icon: ShieldOff, color: "text-destructive", bgColor: "bg-destructive/10" },
  fullscreen_warning_shown: { label: "⚠️ Warning Displayed", icon: Flag, color: "text-accent", bgColor: "bg-accent/10" },
  "fullscreen-warning-shown": { label: "⚠️ Warning Displayed", icon: Flag, color: "text-accent", bgColor: "bg-accent/10" },
  exam_terminated: { label: "🚫 Exam Terminated", icon: ShieldOff, color: "text-destructive", bgColor: "bg-destructive/10" },
  "exam-terminated-fullscreen": { label: "🚫 Exam Terminated", icon: ShieldOff, color: "text-destructive", bgColor: "bg-destructive/10" },
};

/** Audit log for display: API shape plus optional offline flag */
type AuditLogDisplay = api.AuditLog & { isOffline?: boolean };

const AuditLogs = () => {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const [exams, setExams] = useState<api.ApiExam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<api.ExamAttemptForMonitoring[]>([]);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<api.AuditLog[]>([]);
  const [offlineLogs, setOfflineLogs] = useState<Array<{ id: string; eventType: string; eventData: Record<string, unknown>; clientTimestamp: number }>>([]);
  const [selectedEvent, setSelectedEvent] = useState<AuditLogDisplay | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingExams, setLoadingExams] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [generatingSummary, setGeneratingSummary] = useState(false);

  const mergedLogs = useMemo((): AuditLogDisplay[] => {
    const offlineAsDisplay: AuditLogDisplay[] = offlineLogs.map((ol) => ({
      id: ol.id,
      attemptId: selectedAttemptId ?? "",
      eventType: ol.eventType,
      eventData: ol.eventData,
      clientTimestamp: new Date(ol.clientTimestamp).toISOString(),
      serverTimestamp: new Date(ol.clientTimestamp).toISOString(),
      ipAddress: null,
      userAgent: null,
      previousLogHash: null,
      logHash: "",
      createdAt: new Date(ol.clientTimestamp).toISOString(),
      isOffline: true,
    }));
    const combined = [...auditLogs, ...offlineAsDisplay];
    combined.sort((a, b) => new Date(a.serverTimestamp).getTime() - new Date(b.serverTimestamp).getTime());
    return combined;
  }, [auditLogs, offlineLogs, selectedAttemptId]);

  const fetchExams = useCallback(async () => {
    if (!accessToken) {
      setLoadingExams(false);
      return;
    }
    setLoadingExams(true);
    try {
      const list = await api.listExams(accessToken);
      setExams(Array.isArray(list) ? list : []);
    } catch {
      toast({ title: "Failed to load exams", variant: "destructive" });
    } finally {
      setLoadingExams(false);
    }
  }, [accessToken]);

  const fetchAttempts = useCallback(async () => {
    if (!accessToken || !selectedExamId) return;
    setLoading(true);
    try {
      const attemptsData = await api.getExamAttempts(accessToken, selectedExamId);
      setAttempts(attemptsData.attempts || []);
    } catch (e) {
      toast({ title: "Failed to load attempts", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [accessToken, selectedExamId]);

  const fetchAuditLogs = useCallback(async () => {
    if (!accessToken || !selectedAttemptId) return;
    setLoadingLogs(true);
    try {
      const [logs, offline] = await Promise.all([
        api.listAuditLogs(accessToken, selectedAttemptId),
        getAuditLogsByAttempt(selectedAttemptId),
      ]);
      setAuditLogs(logs);
      setOfflineLogs(offline.map((o) => ({ id: o.id, eventType: o.eventType, eventData: o.eventData, clientTimestamp: o.clientTimestamp })));
    } catch (e) {
      setAuditLogs([]);
      toast({ title: "Failed to load audit logs", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
      try {
        const offline = await getAuditLogsByAttempt(selectedAttemptId);
        setOfflineLogs(offline.map((o) => ({ id: o.id, eventType: o.eventType, eventData: o.eventData, clientTimestamp: o.clientTimestamp })));
      } catch {
        setOfflineLogs([]);
      }
    } finally {
      setLoadingLogs(false);
    }
  }, [accessToken, selectedAttemptId]);

  useEffect(() => {
    void fetchExams();
  }, [fetchExams]);

  useEffect(() => {
    if (selectedExamId) {
      void fetchAttempts();
    } else {
      setAttempts([]);
    }
  }, [selectedExamId, fetchAttempts]);

  useEffect(() => {
    if (selectedAttemptId) {
      void fetchAuditLogs();
    } else {
      setAuditLogs([]);
      setOfflineLogs([]);
      setSummary(null);
    }
  }, [selectedAttemptId, fetchAuditLogs]);

  // Auto-generate summary when merged logs are loaded (includes offline)
  useEffect(() => {
    if (mergedLogs.length > 0 && accessToken && selectedAttemptId && !summary && !generatingSummary) {
      const generate = async () => {
        setGeneratingSummary(true);
        try {
          const result = await api.generateAuditSummary(accessToken, {
            attemptId: selectedAttemptId,
            auditLogs: mergedLogs.map((e) => ({
              ...e,
              serverTimestamp: e.serverTimestamp,
              eventType: e.eventType,
              eventData: e.eventData,
            })),
          });
          setSummary(result.summary);
        } catch (e) {
          toast({
            title: "Failed to generate summary",
            description: e instanceof Error ? e.message : "Unknown error",
            variant: "destructive",
          });
        } finally {
          setGeneratingSummary(false);
        }
      };
      void generate();
    }
  }, [mergedLogs, accessToken, selectedAttemptId, summary, generatingSummary]);

  const handleGenerateSummary = async () => {
    if (!accessToken || !selectedAttemptId || mergedLogs.length === 0) return;
    setGeneratingSummary(true);
    setSummary(null);
    try {
      const result = await api.generateAuditSummary(accessToken, {
        attemptId: selectedAttemptId,
        auditLogs: mergedLogs.map((e) => ({
          ...e,
          serverTimestamp: e.serverTimestamp,
          eventType: e.eventType,
          eventData: e.eventData,
        })),
      });
      setSummary(result.summary);
    } catch (e) {
      toast({
        title: "Failed to generate summary",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setGeneratingSummary(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ["Timestamp", "Event Type", "Source", "Event Data"];
    const rows = mergedLogs.map((e) => [
      new Date(e.serverTimestamp).toISOString(),
      e.eventType,
      (e as AuditLogDisplay).isOffline ? "offline" : "server",
      JSON.stringify(e.eventData),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-logs-${selectedAttemptId ?? "export"}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "CSV exported", description: "Audit logs including offline events have been downloaded." });
  };

  const handleDownloadSummaryMarkdown = () => {
    if (!summary || !selectedAttempt) return;
    const name = `${selectedAttempt.student.firstName}-${selectedAttempt.student.lastName}`.replace(/\s+/g, "-");
    const md = `# Audit Log Summary — ${name}\n\n**Attempt ID:** ${selectedAttemptId}\n**Generated:** ${new Date().toISOString()}\n\n---\n\n${summary}`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-summary-${name}-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Summary downloaded", description: "Markdown file has been saved." });
  };

  const handleSelectAttempt = (attemptId: string) => {
    setSelectedAttemptId(attemptId);
    setSelectedEvent(null);
    setSearchQuery("");
    setSummary(null);
  };

  const filteredEvents = mergedLogs.filter(
    (e) => e.eventType.toLowerCase().includes(searchQuery.toLowerCase()) || JSON.stringify(e.eventData).toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedAttempt = attempts.find((a) => a.attemptId === selectedAttemptId);

  // Exam selection view
  if (!selectedExamId) {
    return (
      <DashboardLayout>
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-4xl mx-auto">
          <motion.div variants={fadeInUp}>
            <h1 className="text-2xl font-bold text-foreground">Audit Log Viewer</h1>
            <p className="text-muted-foreground">Select an exam to view audit logs</p>
          </motion.div>

          {loadingExams ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <motion.div variants={fadeInUp} className="grid sm:grid-cols-2 gap-4">
              {exams.filter((e) => e.isPublished).map((exam) => (
                <button
                  key={exam.id}
                  onClick={() => setSelectedExamId(exam.id)}
                  className="card-premium p-4 text-left hover:shadow-lg transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-10 w-10 text-primary shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground group-hover:text-primary transition-colors truncate">{exam.title}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                </button>
              ))}
            </motion.div>
          )}
        </motion.div>
      </DashboardLayout>
    );
  }

  // Attempt selection view
  if (!selectedAttemptId) {
    return (
      <DashboardLayout>
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-4xl mx-auto">
          <motion.div variants={fadeInUp} className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSelectedExamId(null)}>
              ← Back
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Select Attempt</h1>
              <p className="text-muted-foreground">
                {exams.find((e) => e.id === selectedExamId)?.title}
              </p>
            </div>
          </motion.div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : attempts.length === 0 ? (
            <Card className="card-premium border-0">
              <CardContent className="p-12 text-center">
                <Users className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                <p className="text-muted-foreground">No attempts found for this exam</p>
              </CardContent>
            </Card>
          ) : (
            <motion.div variants={fadeInUp} className="grid sm:grid-cols-2 gap-4">
              {attempts.map((attempt) => (
                <button
                  key={attempt.attemptId}
                  onClick={() => handleSelectAttempt(attempt.attemptId)}
                  className="card-premium p-4 text-left hover:shadow-lg transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Users className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground group-hover:text-primary transition-colors truncate">
                        {attempt.student.firstName} {attempt.student.lastName}
                      </p>
                      <p className="text-xs text-muted-foreground">{attempt.student.email}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <div className="flex items-center gap-3 mt-3 pt-3 border-t border-border">
                    <Badge variant="outline" className="text-xs">{attempt.status}</Badge>
                    {attempt.violationCount > 0 && (
                      <Badge variant="outline" className="text-xs border-accent/30 text-accent">{attempt.violationCount} violations</Badge>
                    )}
                  </div>
                </button>
              ))}
            </motion.div>
          )}
        </motion.div>
      </DashboardLayout>
    );
  }

  // Audit log view
  return (
    <DashboardLayout>
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-7xl mx-auto">
        <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSelectedAttemptId(null)} className="shrink-0">
              ← Back
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                {selectedAttempt?.student.firstName} {selectedAttempt?.student.lastName}'s Audit Logs
              </h1>
              <p className="text-muted-foreground">
                {mergedLogs.length > 0
                  ? `${mergedLogs.length} events (${auditLogs.length} server${offlineLogs.length > 0 ? `, ${offlineLogs.length} offline` : ""})`
                  : "No audit events recorded"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={mergedLogs.length === 0}>
              <Download className="h-4 w-4 mr-2" /> Export CSV
            </Button>
            {summary && (
              <Button variant="outline" size="sm" onClick={handleDownloadSummaryMarkdown}>
                <FileDown className="h-4 w-4 mr-2" /> Summary (.md)
              </Button>
            )}
          </div>
        </motion.div>

        {generatingSummary && !summary && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-xl bg-primary/10 border border-primary/30">
            <div className="flex items-center gap-2">
              <Loader2 className="h-5 w-5 text-primary animate-spin shrink-0" />
              <p className="text-sm text-foreground">Generating summary...</p>
            </div>
          </motion.div>
        )}
        {summary && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-xl bg-primary/10 border border-primary/30">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="h-5 w-5 text-primary shrink-0" />
              <h3 className="font-medium text-foreground text-sm">AI-Generated Summary (Markdown)</h3>
            </div>
            <div className="prose prose-sm dark:prose-invert max-w-none text-sm text-foreground">
              <ReactMarkdown>{summary}</ReactMarkdown>
            </div>
          </motion.div>
        )}

        <motion.div variants={fadeInUp}>
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Filter events..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 h-9" />
          </div>
        </motion.div>

        {loadingLogs ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <motion.div variants={fadeInUp} className="grid lg:grid-cols-5 gap-6">
            <div className="lg:col-span-2">
              <Card className="card-premium border-0">
                <CardHeader><CardTitle className="text-base">Event Timeline</CardTitle></CardHeader>
                <CardContent className="p-4">
                  <div className="space-y-0">
                    {filteredEvents.map((event, i) => {
                      const config = eventConfig[event.eventType] || { label: event.eventType, icon: FileText, color: "text-muted-foreground", bgColor: "bg-muted/50" };
                      const EventIcon = config.icon;
                      const isSelected = selectedEvent?.id === event.id;
                      return (
                        <motion.div key={event.id} initial={{ opacity: 0, x: -15 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className="flex gap-3">
                          <div className="flex flex-col items-center">
                            <button
                              onClick={() => setSelectedEvent(event)}
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all ${
                                isSelected ? `${config.bgColor} ring-2 ring-offset-2 ring-offset-card ring-primary shadow-sm` : `${config.bgColor} hover:shadow-sm`
                              }`}
                            >
                              <EventIcon className={`h-3.5 w-3.5 ${config.color}`} />
                            </button>
                            {i < filteredEvents.length - 1 && <div className="w-px flex-1 bg-border min-h-[24px]" />}
                          </div>
                          <button
                            onClick={() => setSelectedEvent(event)}
                            className={`flex-1 min-w-0 pb-4 text-left transition-all ${isSelected ? "opacity-100" : "opacity-70 hover:opacity-100"}`}
                          >
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className={`text-xs font-medium ${config.color}`}>{config.label}</span>
                              {(event as AuditLogDisplay).isOffline && (
                                <Badge variant="outline" className="text-xs border-amber-500/50 text-amber-600 dark:text-amber-400">Offline</Badge>
                              )}
                              {event.eventType.includes("flag") && <Badge variant="outline" className="text-xs border-accent/30 text-accent">Alert</Badge>}
                            </div>
                            <p className="text-sm text-foreground line-clamp-1">
                              {(() => {
                                const data = event.eventData;
                                if (typeof data === "object" && data !== null) {
                                  if ("questionId" in data) return `Question ${data.questionId}`;
                                  if ("questionIndex" in data) return `Question ${Number(data.questionIndex) + 1}`;
                                  if ("reason" in data) return String(data.reason);
                                  if ("message" in data) return String(data.message);
                                  return Object.entries(data).slice(0, 2).map(([k, v]) => `${k}: ${v}`).join(", ");
                                }
                                return String(data);
                              })()}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {new Date(event.serverTimestamp).toLocaleString()}
                              {event.clientTimestamp && (
                                <span className="ml-2 text-muted-foreground/70">
                                  (client: {new Date(event.clientTimestamp).toLocaleTimeString()})
                                </span>
                              )}
                            </p>
                          </button>
                        </motion.div>
                      );
                    })}
                    {filteredEvents.length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-8">No events found</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-3">
              {selectedEvent ? (
                <motion.div key={selectedEvent.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}>
                  <Card className="card-premium border-0">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${eventConfig[selectedEvent.eventType]?.bgColor || "bg-muted/50"}`}>
                            {(() => {
                              const Icon = eventConfig[selectedEvent.eventType]?.icon || FileText;
                              return <Icon className={`h-5 w-5 ${eventConfig[selectedEvent.eventType]?.color || "text-muted-foreground"}`} />;
                            })()}
                          </div>
                          <div>
                            <CardTitle className="text-base">{eventConfig[selectedEvent.eventType]?.label || selectedEvent.eventType}</CardTitle>
                            <p className="text-xs text-muted-foreground">{new Date(selectedEvent.serverTimestamp).toLocaleString()}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {(selectedEvent as AuditLogDisplay).isOffline && (
                            <Badge variant="outline" className="border-amber-500/50 text-amber-600 dark:text-amber-400">Offline</Badge>
                          )}
                          <Badge variant="outline">{selectedEvent.eventType}</Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="p-4 rounded-xl bg-muted/50">
                        <p className="text-xs text-muted-foreground mb-2 font-medium">Event Details</p>
                        <div className="space-y-2">
                          {Object.entries(selectedEvent.eventData as Record<string, unknown>).map(([key, value]) => (
                            <div key={key} className="flex items-start gap-2">
                              <span className="text-xs font-medium text-muted-foreground min-w-[120px] capitalize">
                                {key.replace(/([A-Z])/g, " $1").trim().replace(/^./, (str) => str.toUpperCase())}:
                              </span>
                              <span className="text-sm text-foreground flex-1">
                                {(() => {
                                  if (value === null || value === undefined) return "N/A";
                                  if (typeof value === "boolean") return value ? "Yes" : "No";
                                  if (typeof value === "number") return value.toString();
                                  if (typeof value === "string") return value;
                                  if (Array.isArray(value)) {
                                    return value.length > 0 ? value.join(", ") : "None";
                                  }
                                  if (typeof value === "object") {
                                    return Object.entries(value)
                                      .map(([k, v]) => `${k.replace(/([A-Z])/g, " $1").trim()}: ${v}`)
                                      .join(", ");
                                  }
                                  return String(value);
                                })()}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="p-4 rounded-xl bg-muted/50">
                        <p className="text-xs text-muted-foreground mb-2 font-medium">Timestamps</p>
                        <div className="space-y-1 text-sm">
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">Server:</span>
                            <span className="text-foreground font-mono">{new Date(selectedEvent.serverTimestamp).toLocaleString()}</span>
                          </div>
                          {selectedEvent.clientTimestamp && (
                            <div className="flex items-center justify-between">
                              <span className="text-muted-foreground">Client:</span>
                              <span className="text-foreground font-mono">{new Date(selectedEvent.clientTimestamp).toLocaleString()}</span>
                            </div>
                          )}
                          {selectedEvent.ipAddress && (
                            <div className="flex items-center justify-between">
                              <span className="text-muted-foreground">IP Address:</span>
                              <span className="text-foreground font-mono">{selectedEvent.ipAddress}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ) : (
                <Card className="card-premium border-0">
                  <CardContent className="p-12 text-center">
                    <ClipboardList className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                    <p className="text-muted-foreground">Select an event to view details</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </motion.div>
        )}
      </motion.div>
    </DashboardLayout>
  );
};

export default AuditLogs;
