import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import {
  BarChart3, TrendingUp, Users, AlertTriangle, RefreshCw,
  CheckCircle2, XCircle, Clock, Activity, Loader2, Target, Shield, Zap,
} from "lucide-react";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";
import * as api from "@/lib/api";
import type { ExamAnalytics, ExamSummary, ApiExam } from "@/lib/api";

const InstructorAnalytics = () => {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const [exams, setExams] = useState<ApiExam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [analytics, setAnalytics] = useState<ExamAnalytics | null>(null);
  const [summary, setSummary] = useState<ExamSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [generatingSummary, setGeneratingSummary] = useState(false);

  useEffect(() => {
    if (accessToken) {
      loadExams();
    }
  }, [accessToken]);

  useEffect(() => {
    if (selectedExamId && accessToken) {
      loadAnalytics();
      loadSummary();
    }
  }, [selectedExamId, accessToken]);

  const loadExams = async () => {
    if (!accessToken) return;
    try {
      const list = await api.listExams(accessToken);
      setExams(list);
      if (list.length > 0 && !selectedExamId) {
        setSelectedExamId(list[0].id);
      }
    } catch (e) {
      toast({
        title: "Failed to load exams",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  const loadAnalytics = async () => {
    if (!accessToken || !selectedExamId) return;
    setLoading(true);
    try {
      const data = await api.getExamAnalytics(accessToken, selectedExamId);
      setAnalytics(data);
    } catch (e) {
      toast({
        title: "Failed to load analytics",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadSummary = async () => {
    if (!accessToken || !selectedExamId) return;
    setLoadingSummary(true);
    try {
      const data = await api.getExamSummary(accessToken, selectedExamId);
      setSummary(data);
    } catch (e) {
      // Summary might not exist yet, that's okay
      setSummary(null);
    } finally {
      setLoadingSummary(false);
    }
  };

  const handleGenerateSummary = async () => {
    if (!accessToken || !selectedExamId) return;
    setGeneratingSummary(true);
    try {
      const data = await api.generateExamSummary(accessToken, selectedExamId);
      setSummary(data);
      toast({
        title: "Summary generated",
        description: "Exam summary has been generated successfully.",
      });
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

  const selectedExam = exams.find((e) => e.id === selectedExamId);

  return (
    <DashboardLayout>
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="space-y-6 max-w-7xl mx-auto"
      >
        <motion.div variants={fadeInUp} className="rounded-2xl bg-gradient-to-br from-primary/10 via-background to-secondary/5 border border-border/50 p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center">
                <BarChart3 className="h-7 w-7 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-foreground tracking-tight">Exam Analytics & Reporting</h1>
                <p className="text-muted-foreground text-sm mt-0.5">Insights into performance, reliability, and student outcomes</p>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Select value={selectedExamId} onValueChange={setSelectedExamId}>
                <SelectTrigger className="w-full sm:w-72 h-10 bg-background/80">
                  <SelectValue placeholder="Select an exam" />
                </SelectTrigger>
                <SelectContent>
                  {exams.map((exam) => (
                    <SelectItem key={exam.id} value={exam.id}>
                      {exam.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 shrink-0"
                onClick={loadAnalytics}
                disabled={loading || !selectedExamId}
              >
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </div>
        </motion.div>

        {!selectedExamId ? (
          <motion.div variants={fadeInUp}>
            <Card className="card-premium border-0">
              <CardContent className="p-12 text-center">
                <BarChart3 className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="font-semibold text-foreground mb-1">No exam selected</h3>
                <p className="text-sm text-muted-foreground">Please select an exam to view analytics</p>
              </CardContent>
            </Card>
          </motion.div>
        ) : loading ? (
          <div className="flex items-center justify-center min-h-[400px]">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : analytics ? (
          <>
            {/* Overview Stats */}
            <motion.div variants={fadeInUp} className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Total Attempts", value: analytics.overview.totalAttempts, icon: Users, color: "text-primary", bg: "bg-primary/10" },
                { label: "Completed", value: analytics.overview.completedAttempts, icon: CheckCircle2, color: "text-success", bg: "bg-success/10" },
                { label: "In Progress", value: analytics.overview.inProgressAttempts, icon: Clock, color: "text-accent", bg: "bg-accent/10" },
                { label: "Completion Rate", value: `${analytics.overview.completionRate.toFixed(1)}%`, icon: TrendingUp, color: "text-secondary", bg: "bg-secondary/10" },
              ].map((stat, i) => (
                <Card key={i} className="card-premium border-0 overflow-hidden hover:shadow-md transition-shadow">
                  <CardContent className="p-0">
                    <div className={`p-4 ${stat.bg}`}>
                      <stat.icon className={`h-6 w-6 ${stat.color} mb-2`} />
                      <div className="text-2xl font-bold text-foreground tabular-nums">{stat.value}</div>
                      <p className="text-xs text-muted-foreground mt-1 font-medium">{stat.label}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </motion.div>

            {/* Completion rate bar */}
            <motion.div variants={fadeInUp} className="flex flex-col gap-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground font-medium">Overall completion</span>
                <span className="font-semibold text-foreground">{analytics.overview.completionRate.toFixed(1)}%</span>
              </div>
              <Progress value={analytics.overview.completionRate} className="h-2" />
            </motion.div>

            <Tabs defaultValue="scores" className="space-y-4">
              <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto gap-1 p-1 bg-muted/50">
                <TabsTrigger value="scores" className="gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <Target className="h-4 w-4 hidden sm:inline" /> Scores
                </TabsTrigger>
                <TabsTrigger value="reliability" className="gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <Shield className="h-4 w-4 hidden sm:inline" /> Reliability
                </TabsTrigger>
                <TabsTrigger value="students" className="gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <Users className="h-4 w-4 hidden sm:inline" /> Students
                </TabsTrigger>
                <TabsTrigger value="summary" className="gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <Activity className="h-4 w-4 hidden sm:inline" /> Summary
                </TabsTrigger>
              </TabsList>

              <TabsContent value="scores" className="space-y-4">
                <motion.div variants={fadeInUp} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card className="card-premium border-0 shadow-sm">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Target className="h-5 w-5 text-primary" /> Score Statistics
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Average Score</span>
                        <span className="font-semibold">{analytics.scores.averageScore?.toFixed(1) ?? "N/A"}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Median Score</span>
                        <span className="font-semibold">{analytics.scores.medianScore?.toFixed(1) ?? "N/A"}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Min Score</span>
                        <span className="font-semibold">{analytics.scores.minScore?.toFixed(1) ?? "N/A"}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Max Score</span>
                        <span className="font-semibold">{analytics.scores.maxScore?.toFixed(1) ?? "N/A"}%</span>
                      </div>
                      {analytics.scores.passRate != null && (
                        <div className="flex justify-between pt-2 border-t">
                          <span className="text-muted-foreground">Pass Rate</span>
                          <Badge variant={analytics.scores.passRate >= 70 ? "default" : "destructive"}>
                            {analytics.scores.passRate.toFixed(1)}%
                          </Badge>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              </TabsContent>

              <TabsContent value="reliability" className="space-y-4">
                <motion.div variants={fadeInUp} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card className="card-premium border-0 shadow-sm">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Shield className="h-5 w-5 text-primary" /> System Reliability
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Sync Failures</span>
                        <Badge variant={analytics.systemReliability.syncFailures === 0 ? "default" : "destructive"}>
                          {analytics.systemReliability.syncFailures}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Recovery Events</span>
                        <span className="font-semibold">{analytics.systemReliability.recoveryEvents}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Integrity Violations</span>
                        <Badge variant={analytics.systemReliability.integrityViolations === 0 ? "default" : "destructive"}>
                          {analytics.systemReliability.integrityViolations}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Connection Issues</span>
                        <span className="font-semibold">{analytics.systemReliability.connectionIssues}</span>
                      </div>
                      <div className="flex justify-between pt-2 border-t">
                        <span className="text-muted-foreground">Sync Success Rate</span>
                        <Badge variant={analytics.systemReliability.syncSuccessRate >= 95 ? "default" : "destructive"}>
                          {analytics.systemReliability.syncSuccessRate.toFixed(1)}%
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              </TabsContent>

              <TabsContent value="students" className="space-y-4">
                <motion.div variants={fadeInUp}>
                  <Card className="card-premium border-0 shadow-sm">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Users className="h-5 w-5 text-primary" /> Student Performance
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-border text-muted-foreground">
                              <th className="text-left py-3 px-2 font-medium">Student</th>
                              <th className="text-left py-3 px-2 font-medium">Status</th>
                              <th className="text-left py-3 px-2 font-medium">Score</th>
                              <th className="text-left py-3 px-2 font-medium">Issues</th>
                            </tr>
                          </thead>
                          <tbody>
                            {analytics.studentPerformance.map((student) => (
                              <tr key={student.attemptId} className="border-b border-border last:border-0 hover:bg-muted/50">
                                <td className="py-3 px-2">
                                  {student.student.firstName} {student.student.lastName}
                                </td>
                                <td className="py-3 px-2">
                                  <Badge variant="outline">{student.status}</Badge>
                                </td>
                                <td className="py-3 px-2">
                                  {student.percentage != null && !isNaN(Number(student.percentage)) && Number(student.percentage) > 0 ? (
                                    <span className={`font-medium ${Number(student.percentage) >= 70 ? "text-success" : "text-destructive"}`}>
                                    {Number(student.percentage).toFixed(1)}%
                                  </span>
                                  ) : (
                                    <span className="text-muted-foreground">—</span>
                                  )}
                                </td>
                                <td className="py-3 px-2">
                                  <div className="flex items-center gap-2">
                                    {student.hasViolations && (
                                      <Badge variant="destructive" className="text-xs">
                                        {student.violationCount} violations
                                      </Badge>
                                    )}
                                    {student.syncFailureCount > 0 && (
                                      <Badge variant="outline" className="text-xs">
                                        {student.syncFailureCount} sync failures
                                      </Badge>
                                    )}
                                    {!student.hasViolations && student.syncFailureCount === 0 && (
                                      <span className="text-muted-foreground text-xs">No issues</span>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              </TabsContent>

              <TabsContent value="summary" className="space-y-4">
                <motion.div variants={fadeInUp}>
                  <Card className="card-premium border-0 shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Zap className="h-5 w-5 text-primary" /> Exam Summary
                      </CardTitle>
                      {!summary && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleGenerateSummary}
                          disabled={generatingSummary}
                        >
                          {generatingSummary ? (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Activity className="h-4 w-4 mr-2" />
                          )}
                          Generate Summary
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent>
                      {loadingSummary ? (
                        <div className="flex items-center justify-center py-8">
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                      ) : summary ? (
                        <div className="space-y-4">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div>
                              <p className="text-xs text-muted-foreground">Completion Rate</p>
                              <p className="text-lg font-semibold">{summary.completionRate?.toFixed(1) ?? "N/A"}%</p>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground">Average Score</p>
                              <p className="text-lg font-semibold">{summary.averageScore?.toFixed(1) ?? "N/A"}%</p>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground">Pass Rate</p>
                              <p className="text-lg font-semibold">{summary.passRate?.toFixed(1) ?? "N/A"}%</p>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground">Generated At</p>
                              <p className="text-sm font-medium">{new Date(summary.generatedAt).toLocaleString()}</p>
                            </div>
                          </div>
                          <div className="pt-4 border-t">
                            <h4 className="font-semibold mb-2">System Reliability</h4>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                              <div>
                                <p className="text-muted-foreground">Sync Success Rate</p>
                                <p className="font-medium">{summary.systemReliabilityMetrics.syncSuccessRate.toFixed(1)}%</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">Recovery Events</p>
                                <p className="font-medium">{summary.recoveryEvents}</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">Integrity Violations</p>
                                <p className="font-medium">{summary.integrityViolations}</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">Connection Issues</p>
                                <p className="font-medium">{summary.connectionIssues}</p>
                              </div>
                            </div>
                          </div>
                          <div className="pt-4 border-t">
                            <h4 className="font-semibold mb-2">Audit Log Summary</h4>
                            <div className="text-sm space-y-1">
                              <p className="text-muted-foreground">Total Events: <span className="font-medium">{summary.auditLogSummary.totalEvents}</span></p>
                              <p className="text-muted-foreground">Avg Events per Attempt: <span className="font-medium">{summary.auditLogSummary.averageEventsPerAttempt.toFixed(1)}</span></p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-8 text-muted-foreground">
                          <p>No summary available. Click "Generate Summary" to create one.</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              </TabsContent>
            </Tabs>
          </>
        ) : null}
      </motion.div>
    </DashboardLayout>
  );
};

export default InstructorAnalytics;
