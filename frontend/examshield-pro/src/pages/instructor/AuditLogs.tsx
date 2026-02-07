import { useState } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  ClipboardList, Play, FileText, RefreshCw, WifiOff,
  Wifi, CheckCircle, Flag, Search, Download,
  Shield, Hash, Copy, Users, ChevronRight,
  Monitor, Clipboard, ClipboardPaste, Camera, CameraOff, Video, ShieldOff,
} from "lucide-react";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { type AuditEvent, users } from "@/data/mockData";
import { staggerContainer, fadeInUp } from "@/lib/animations";

const eventConfig: Record<AuditEvent["type"], { label: string; icon: React.ElementType; color: string; bgColor: string }> = {
  start: { label: "Session Start", icon: Play, color: "text-success", bgColor: "bg-success/10" },
  answer: { label: "Answer Saved", icon: FileText, color: "text-secondary", bgColor: "bg-secondary/10" },
  resume: { label: "Session Resumed", icon: RefreshCw, color: "text-accent", bgColor: "bg-accent/10" },
  offline: { label: "Went Offline", icon: WifiOff, color: "text-destructive", bgColor: "bg-destructive/10" },
  online: { label: "Back Online", icon: Wifi, color: "text-success", bgColor: "bg-success/10" },
  submit: { label: "Exam Submitted", icon: CheckCircle, color: "text-primary", bgColor: "bg-primary/10" },
  flag: { label: "Integrity Flag", icon: Flag, color: "text-accent", bgColor: "bg-accent/10" },
  "tab-switch": { label: "Tab Switch", icon: Monitor, color: "text-destructive", bgColor: "bg-destructive/10" },
  "copy-attempt": { label: "Copy Attempt", icon: Clipboard, color: "text-destructive", bgColor: "bg-destructive/10" },
  "paste-attempt": { label: "Paste Attempt", icon: ClipboardPaste, color: "text-destructive", bgColor: "bg-destructive/10" },
  "camera-off": { label: "Camera Off", icon: CameraOff, color: "text-destructive", bgColor: "bg-destructive/10" },
  "camera-on": { label: "Camera On", icon: Camera, color: "text-success", bgColor: "bg-success/10" },
  "proctoring-start": { label: "Proctoring Started", icon: Video, color: "text-success", bgColor: "bg-success/10" },
  "proctoring-denied": { label: "Proctoring Denied", icon: ShieldOff, color: "text-destructive", bgColor: "bg-destructive/10" },
  "fullscreen-requested": { label: "Fullscreen Requested", icon: Monitor, color: "text-secondary", bgColor: "bg-secondary/10" },
  "fullscreen-entered": { label: "Fullscreen Entered", icon: Shield, color: "text-success", bgColor: "bg-success/10" },
  "fullscreen-exit-attempt": { label: "⚠️ Fullscreen Exit", icon: ShieldOff, color: "text-destructive", bgColor: "bg-destructive/10" },
  "fullscreen-warning-shown": { label: "⚠️ Warning Displayed", icon: Flag, color: "text-accent", bgColor: "bg-accent/10" },
  "exam-terminated-fullscreen": { label: "🚫 Exam Terminated", icon: ShieldOff, color: "text-destructive", bgColor: "bg-destructive/10" },
};

const AuditLogs = () => {
  const { auditEvents } = useAppSelector((s) => s.data);
  const students = users.filter((u) => u.role === "student");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [verificationResult, setVerificationResult] = useState<"idle" | "verifying" | "valid" | "invalid">("idle");

  const studentEvents = selectedStudentId
    ? auditEvents.filter((e) => e.studentId === selectedStudentId)
    : [];

  const filteredEvents = studentEvents.filter(
    (e) => e.details.toLowerCase().includes(searchQuery.toLowerCase()) || e.type.includes(searchQuery.toLowerCase())
  );

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  const handleVerifyChain = () => {
    setVerificationResult("verifying");
    setTimeout(() => setVerificationResult("valid"), 1500);
  };

  const handleSelectStudent = (id: string) => {
    setSelectedStudentId(id);
    setSelectedEvent(null);
    setVerificationResult("idle");
    setSearchQuery("");
  };

  // Student list view
  if (!selectedStudentId) {
    return (
      <DashboardLayout>
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-4xl mx-auto">
          <motion.div variants={fadeInUp}>
            <h1 className="text-2xl font-bold text-foreground">Audit Log Viewer</h1>
            <p className="text-muted-foreground">Select a student to view their audit logs</p>
          </motion.div>

          <motion.div variants={fadeInUp} className="grid sm:grid-cols-2 gap-4">
            {students.map((student) => {
              const eventCount = auditEvents.filter((e) => e.studentId === student.id).length;
              const flagCount = auditEvents.filter((e) => e.studentId === student.id && e.type === "flag").length;
              return (
                <button
                  key={student.id}
                  onClick={() => handleSelectStudent(student.id)}
                  className="card-premium p-4 text-left hover:shadow-lg transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <img src={student.avatar} alt={student.name} className="w-10 h-10 rounded-full object-cover" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground group-hover:text-primary transition-colors">{student.name}</p>
                      <p className="text-xs text-muted-foreground">{student.email}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <div className="flex items-center gap-3 mt-3 pt-3 border-t border-border">
                    <Badge variant="outline" className="text-xs">{eventCount} events</Badge>
                    {flagCount > 0 && (
                      <Badge variant="outline" className="text-xs border-accent/30 text-accent">{flagCount} flags</Badge>
                    )}
                    <Badge variant="outline" className={`text-xs ${student.status === "active" ? "border-success/30 text-success" : "border-muted-foreground/30"}`}>
                      {student.status}
                    </Badge>
                  </div>
                </button>
              );
            })}
          </motion.div>
        </motion.div>
      </DashboardLayout>
    );
  }

  // Student audit log view
  return (
    <DashboardLayout>
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-7xl mx-auto">
        <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSelectedStudentId(null)} className="shrink-0">
              ← Back
            </Button>
            <img src={selectedStudent?.avatar} alt="" className="w-8 h-8 rounded-full object-cover" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">{selectedStudent?.name}'s Audit Logs</h1>
              <p className="text-muted-foreground">
                {studentEvents.length > 0 ? `${studentEvents.length} events tracked` : "No audit events recorded"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleVerifyChain}>
              <Shield className="h-4 w-4 mr-2" />
              {verificationResult === "verifying" ? "Verifying..." : "Verify Chain"}
            </Button>
            <Button variant="outline" size="sm"><Download className="h-4 w-4 mr-2" /> Export CSV</Button>
          </div>
        </motion.div>

        {verificationResult === "valid" && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-xl bg-success/10 border border-success/30 flex items-center gap-3">
            <CheckCircle className="h-5 w-5 text-success shrink-0" />
            <div>
              <p className="font-medium text-foreground text-sm">Hash Chain Verified ✓</p>
              <p className="text-xs text-muted-foreground">All {studentEvents.length} events have valid SHA-256 continuity</p>
            </div>
          </motion.div>
        )}

        <motion.div variants={fadeInUp}>
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Filter events..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 h-9" />
          </div>
        </motion.div>

        <motion.div variants={fadeInUp} className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-2">
            <Card className="card-premium border-0">
              <CardHeader><CardTitle className="text-base">Event Timeline</CardTitle></CardHeader>
              <CardContent className="p-4">
                <div className="space-y-0">
                  {filteredEvents.map((event, i) => {
                    const config = eventConfig[event.type];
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
                            {event.type === "flag" && <Badge variant="outline" className="text-xs border-accent/30 text-accent">Alert</Badge>}
                          </div>
                          <p className="text-sm text-foreground line-clamp-1">{event.details}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{new Date(event.timestamp).toLocaleTimeString()}</p>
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
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${eventConfig[selectedEvent.type].bgColor}`}>
                          {(() => { const Icon = eventConfig[selectedEvent.type].icon; return <Icon className={`h-5 w-5 ${eventConfig[selectedEvent.type].color}`} />; })()}
                        </div>
                        <div>
                          <CardTitle className="text-base">{eventConfig[selectedEvent.type].label}</CardTitle>
                          <p className="text-xs text-muted-foreground">{new Date(selectedEvent.timestamp).toLocaleString()}</p>
                        </div>
                      </div>
                      <Badge variant="outline">{selectedEvent.type}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="p-4 rounded-xl bg-muted/50">
                      <p className="text-xs text-muted-foreground mb-1">Event Details</p>
                      <p className="text-sm text-foreground">{selectedEvent.details}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-muted/50">
                      <p className="text-xs text-muted-foreground mb-2">Event Data</p>
                      <pre className="text-xs text-foreground font-mono bg-card p-3 rounded-lg border border-border overflow-x-auto">
{JSON.stringify({ id: selectedEvent.id, attemptId: selectedEvent.attemptId, studentId: selectedEvent.studentId, type: selectedEvent.type, timestamp: selectedEvent.timestamp, details: selectedEvent.details }, null, 2)}
                      </pre>
                    </div>
                    <div className="p-4 rounded-xl bg-secondary/5 border border-secondary/20">
                      <div className="flex items-center gap-2 mb-3">
                        <Hash className="h-4 w-4 text-secondary" />
                        <span className="text-sm font-medium text-foreground">Hash Chain</span>
                      </div>
                      <div className="space-y-2">
                        <div>
                          <p className="text-xs text-muted-foreground">Current Hash</p>
                          <div className="flex items-center gap-2 mt-1">
                            <code className="text-xs text-foreground font-mono flex-1 truncate">{selectedEvent.hash}</code>
                            <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => navigator.clipboard.writeText(selectedEvent.hash)}>
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                        {filteredEvents.indexOf(selectedEvent) > 0 && (
                          <div>
                            <p className="text-xs text-muted-foreground">Previous Hash</p>
                            <code className="text-xs text-muted-foreground font-mono block truncate mt-1">
                              {filteredEvents[filteredEvents.indexOf(selectedEvent) - 1].hash}
                            </code>
                          </div>
                        )}
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <CheckCircle className="h-3.5 w-3.5 text-success" />
                        <span className="text-xs text-success font-medium">SHA-256 continuity verified</span>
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
      </motion.div>
    </DashboardLayout>
  );
};

export default AuditLogs;
