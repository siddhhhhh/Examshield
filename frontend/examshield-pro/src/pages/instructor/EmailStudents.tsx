import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Mail, Send, Loader2, Trash2, Play, AlertCircle } from "lucide-react";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { toast } from "@/hooks/use-toast";
import {
  listExams,
  listEmailSchedules,
  createEmailSchedule,
  deleteEmailSchedule,
  runEmailScheduleNow,
  type ApiExam,
  type ApiEmailSchedule,
} from "@/lib/api";
import { fadeInUp, staggerContainer } from "@/lib/animations";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";

const CRON_PRESETS: { value: string; label: string }[] = [
  { value: "0 9 * * *", label: "Daily at 9:00 AM" },
  { value: "0 8 * * *", label: "Daily at 8:00 AM" },
  { value: "0 9 * * 1", label: "Weekly on Monday at 9:00 AM" },
  { value: "0 8 * * 1-5", label: "Weekdays at 8:00 AM" },
  { value: "0 10 * * 0", label: "Weekly on Sunday at 10:00 AM" },
];

function formatLastRun(lastRunAt: string | null): string {
  if (!lastRunAt) return "Never";
  const d = new Date(lastRunAt);
  return d.toLocaleString();
}

const EmailStudents = () => {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const [exams, setExams] = useState<ApiExam[]>([]);
  const [schedules, setSchedules] = useState<ApiEmailSchedule[]>([]);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [examId, setExamId] = useState<string>("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [cronExpression, setCronExpression] = useState(CRON_PRESETS[0].value);
  const [createLoading, setCreateLoading] = useState(false);

  const fetchExams = useCallback(async () => {
    if (!accessToken) return;
    try {
      const list = await listExams(accessToken);
      setExams(Array.isArray(list) ? list : []);
    } catch {
      toast({ title: "Could not load exams", variant: "destructive" });
    }
  }, [accessToken]);

  const fetchSchedules = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await listEmailSchedules(accessToken);
      setSchedules(res.schedules ?? []);
      setEmailConfigured(res.emailConfigured ?? false);
    } catch {
      toast({ title: "Could not load email schedules", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void fetchExams();
  }, [fetchExams]);

  useEffect(() => {
    void fetchSchedules();
  }, [fetchSchedules]);

  const handleCreate = async () => {
    if (!accessToken || !examId?.trim()) {
      toast({ title: "Select an exam", variant: "destructive" });
      return;
    }
    if (!subject.trim()) {
      toast({ title: "Enter a subject", variant: "destructive" });
      return;
    }
    if (!body.trim()) {
      toast({ title: "Enter message body", variant: "destructive" });
      return;
    }
    setCreateLoading(true);
    try {
      await createEmailSchedule(accessToken, {
        examId: examId.trim(),
        subject: subject.trim(),
        body: body.trim(),
        cronExpression: cronExpression.trim(),
      });
      toast({ title: "Schedule created", description: "Emails will be sent to students enrolled in this exam at the scheduled time." });
      setSubject("");
      setBody("");
      void fetchSchedules();
    } catch (e) {
      toast({ title: "Failed to create schedule", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setCreateLoading(false);
    }
  };

  const handleRunNow = async (id: string) => {
    if (!accessToken) return;
    setSending(id);
    try {
      await runEmailScheduleNow(accessToken, id);
      toast({ title: "Emails sent", description: "The scheduled email was sent to all students enrolled in that exam." });
      void fetchSchedules();
    } catch (e) {
      toast({ title: "Send failed", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setSending(null);
    }
  };

  const handleDelete = async () => {
    if (!accessToken || !deleteId) return;
    try {
      await deleteEmailSchedule(accessToken, deleteId);
      toast({ title: "Schedule deleted" });
      setDeleteId(null);
      void fetchSchedules();
    } catch (e) {
      toast({ title: "Delete failed", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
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
        <motion.div variants={fadeInUp} className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center">
            <Mail className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Email Students</h1>
            <p className="text-muted-foreground text-sm">
              Schedule or send emails to all students enrolled in an exam
            </p>
          </div>
        </motion.div>

        {!emailConfigured && (
          <motion.div variants={fadeInUp}>
            <Card className="border-amber-500/30 bg-amber-500/5">
              <CardContent className="py-4 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-foreground">SMTP not configured</p>
                  <p className="text-muted-foreground mt-1">
                    Scheduled emails will be created but not sent until the server has SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS) configured.
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        <motion.div variants={fadeInUp}>
          <Card>
            <CardHeader>
              <CardTitle>New scheduled email</CardTitle>
              <p className="text-sm text-muted-foreground">
                Choose an exam; only students who have attempted that exam will receive the email.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Exam</Label>
                <Select value={examId} onValueChange={setExamId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an exam" />
                  </SelectTrigger>
                  <SelectContent>
                    {exams.map((exam) => (
                      <SelectItem key={exam.id} value={exam.id}>
                        {exam.title}
                      </SelectItem>
                    ))}
                    {exams.length === 0 && (
                      <SelectItem value="__none__" disabled>
                        No exams found
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Subject</Label>
                <Input
                  placeholder="e.g. Reminder: Exam tomorrow"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Message</Label>
                <Textarea
                  placeholder="Write your message to students..."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={4}
                  className="resize-none"
                />
              </div>
              <div className="space-y-2">
                <Label>Schedule</Label>
                <Select value={cronExpression} onValueChange={setCronExpression}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CRON_PRESETS.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                className="gradient-primary text-primary-foreground border-0"
                onClick={handleCreate}
                disabled={createLoading || !examId || !subject.trim() || !body.trim()}
              >
                {createLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
                Create schedule
              </Button>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={fadeInUp}>
          <Card>
            <CardHeader>
              <CardTitle>Your scheduled emails</CardTitle>
              <p className="text-sm text-muted-foreground">
                Run now to send immediately to enrolled students, or wait for the cron time.
              </p>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : schedules.length === 0 ? (
                <p className="text-muted-foreground text-sm py-6 text-center">
                  No scheduled emails yet. Create one above.
                </p>
              ) : (
                <ul className="space-y-3">
                  {schedules.map((s) => (
                    <li
                      key={s.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border border-border bg-muted/30"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-foreground truncate">{s.subject}</p>
                        <p className="text-sm text-muted-foreground">
                          Exam: {s.exam?.title ?? (s.examId ? "Unknown" : "All students")}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {CRON_PRESETS.find((p) => p.value === s.cronExpression)?.label ?? s.cronExpression} · Last run: {formatLastRun(s.lastRunAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRunNow(s.id)}
                          disabled={sending === s.id}
                        >
                          {sending === s.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                          Run now
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteId(s.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>

      <DeleteConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete scheduled email?"
        description="This schedule will stop running. Past sent emails are not affected."
      />
    </DashboardLayout>
  );
};

export default EmailStudents;
