import { useState } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Users, AlertTriangle, CheckCircle,
  WifiOff, Clock, Flag, Activity, RefreshCw,
  Radio,
} from "lucide-react";
import { AnimatedCounter } from "@/components/shared/AnimatedCounter";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { studentMonitorData, type StudentMonitor } from "@/data/mockData";
import { staggerContainer, fadeInUp } from "@/lib/animations";

const LiveMonitor = () => {
  const { exams, integrityAlerts } = useAppSelector((s) => s.data);
  const [selectedStudent, setSelectedStudent] = useState<StudentMonitor | null>(null);

  const activeExam = exams.find((e) => e.status === "in-progress");

  const activeCount = studentMonitorData.filter((s) => s.status === "active").length;
  const submittedCount = studentMonitorData.filter((s) => s.status === "submitted").length;
  const offlineCount = studentMonitorData.filter((s) => s.status === "offline").length;
  const flaggedCount = studentMonitorData.filter((s) => s.flagged).length;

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
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success/10">
                <Radio className="h-3 w-3 text-success animate-pulse" />
                <span className="text-xs font-medium text-success">Live</span>
              </div>
            </div>
            <p className="text-muted-foreground">
              {activeExam ? `${activeExam.title} — Real-time student monitoring` : "No active exams — monitoring paused"}
            </p>
          </div>
          <Button variant="outline" className="gap-2"><RefreshCw className="h-4 w-4" /> Refresh</Button>
        </motion.div>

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
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {studentMonitorData.map((student, i) => {
                  const status = statusConfig[student.status];
                  const StatusIcon = status.icon;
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
                          <div className="w-10 h-10 rounded-full overflow-hidden">
                            <img src={student.avatar} alt={student.name} className="w-full h-full object-cover" />
                          </div>
                          <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-card ${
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
                {selectedStudent.flagged && (
                  <div className="mt-4 p-4 rounded-xl border border-accent/30 bg-accent/5">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-accent" />
                      <span className="text-sm font-medium text-foreground">Integrity Alert</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Tab switch detected — possible integrity violation</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}
        
        {/* Real-time Integrity Alerts Section */}
        {integrityAlerts.length > 0 && (
          <motion.div variants={fadeInUp}>
            <Card className="card-premium border-0">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-accent" />
                  Integrity Alerts ({integrityAlerts.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {integrityAlerts.slice(0, 10).map((alert) => (
                  <div
                    key={alert.id}
                    className={`p-4 rounded-xl border ${
                      alert.severity === "critical"
                        ? "border-destructive/50 bg-destructive/5"
                        : alert.severity === "warning"
                        ? "border-accent/50 bg-accent/5"
                        : "border-secondary/30 bg-secondary/5"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded-lg ${
                        alert.severity === "critical"
                          ? "bg-destructive/20"
                          : alert.severity === "warning"
                          ? "bg-accent/20"
                          : "bg-secondary/20"
                      }`}>
                        <AlertTriangle className={`h-4 w-4 ${
                          alert.severity === "critical"
                            ? "text-destructive"
                            : alert.severity === "warning"
                            ? "text-accent"
                            : "text-secondary"
                        }`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              alert.severity === "critical"
                                ? "border-destructive/30 text-destructive"
                                : alert.severity === "warning"
                                ? "border-accent/30 text-accent"
                                : "border-secondary/30 text-secondary"
                            }`}
                          >
                            {alert.severity.toUpperCase()}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {new Date(alert.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-foreground mb-1">
                          {alert.studentName} — {alert.examTitle}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {alert.message}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </motion.div>
    </DashboardLayout>
  );
};

export default LiveMonitor;
