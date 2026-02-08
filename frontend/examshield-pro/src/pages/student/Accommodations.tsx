import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Clock,
  Plus,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileText,
} from "lucide-react";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";
import * as api from "@/lib/api";
import type { AccommodationRequest } from "@/lib/api";

const accommodationTypes = [
  { value: "general", label: "General accommodation" },
  { value: "time_extension", label: "Time extension" },
  { value: "separate_room", label: "Separate room" },
  { value: "assistive_technology", label: "Assistive technology" },
  { value: "other", label: "Other" },
];

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "In progress", variant: "outline" },
  approved: { label: "Approved", variant: "default" },
  denied: { label: "Denied", variant: "destructive" },
};

const StudentAccommodations = () => {
  const { accessToken } = useAppSelector((s) => s.auth);
  const [list, setList] = useState<AccommodationRequest[]>([]);
  const [availableExams, setAvailableExams] = useState<(api.AvailableExam | api.UpcomingExam)[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [form, setForm] = useState({
    examId: "",
    accommodationType: "general",
    timeExtensionMinutes: 0,
    specialRequirements: "",
  });

  const loadData = useCallback(async () => {
    const token = typeof accessToken === "string" ? accessToken.trim() : "";
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const [accommodations, available, upcoming] = await Promise.all([
        api.listMyAccommodations(token),
        api.getAvailableExams(token),
        api.getUpcomingExams(token),
      ]);
      setList(Array.isArray(accommodations) ? accommodations : []);
      const seen = new Set<string>();
      const merged: (api.AvailableExam | api.UpcomingExam)[] = [
        ...(Array.isArray(available) ? available : []),
        ...(Array.isArray(upcoming) ? upcoming.filter((e) => {
          if (seen.has(e.id)) return false;
          seen.add(e.id);
          return true;
        }) : []),
      ];
      setAvailableExams(merged);
    } catch (e) {
      toast({
        title: "Failed to load data",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      });
      setList([]);
      setAvailableExams([]);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRequest = async () => {
    if (!form.examId || !accessToken) {
      toast({ title: "Select an exam", variant: "destructive" });
      return;
    }
    setSubmitLoading(true);
    try {
      await api.requestAccommodation(accessToken, form.examId, {
        accommodationType: form.accommodationType,
        timeExtensionMinutes: form.timeExtensionMinutes || undefined,
        specialRequirements: form.specialRequirements.trim()
          ? { note: form.specialRequirements.trim() }
          : undefined,
      });
      toast({ title: "Request submitted", description: "Your instructor will review it." });
      setRequestDialogOpen(false);
      setForm({ examId: "", accommodationType: "general", timeExtensionMinutes: 0, specialRequirements: "" });
      loadData();
    } catch (e) {
      toast({
        title: "Request failed",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setSubmitLoading(false);
    }
  };

  const examsWithoutRequest = availableExams.filter(
    (e) => !list.some((a) => a.examId === e.id)
  );

  return (
    <DashboardLayout>
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="space-y-6 max-w-4xl mx-auto"
      >
        <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">My Accommodations</h1>
            <p className="text-muted-foreground">View and request accessibility accommodations for your exams</p>
          </div>
          <Dialog open={requestDialogOpen} onOpenChange={setRequestDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gradient-primary text-primary-foreground border-0" disabled={examsWithoutRequest.length === 0}>
                <Plus className="h-4 w-4 mr-2" /> Request Accommodation
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Request accommodation</DialogTitle>
                <DialogDescription>
                  Submit a request for an exam. Your instructor will review it.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Exam</Label>
                  <Select value={form.examId} onValueChange={(v) => setForm({ ...form, examId: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select exam" />
                    </SelectTrigger>
                    <SelectContent>
                      {examsWithoutRequest.map((exam) => (
                        <SelectItem key={exam.id} value={exam.id}>
                          {exam.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select value={form.accommodationType} onValueChange={(v) => setForm({ ...form, accommodationType: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {accommodationTypes.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Time extension (minutes, optional)</Label>
                  <Input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={form.timeExtensionMinutes || ""}
                    onChange={(e) => setForm({ ...form, timeExtensionMinutes: parseInt(e.target.value, 10) || 0 })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Special requirements / notes (optional)</Label>
                  <Textarea
                    placeholder="Describe your needs..."
                    value={form.specialRequirements}
                    onChange={(e) => setForm({ ...form, specialRequirements: e.target.value })}
                    rows={3}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setRequestDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleRequest} disabled={submitLoading}>
                  {submitLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Submit request
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </motion.div>

        <motion.div variants={fadeInUp}>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Your accommodation requests
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Requests you have submitted; pending ones are awaiting instructor review.
              </p>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : list.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">You have not submitted any accommodation requests yet.</p>
              ) : (
                <div className="space-y-3">
                  {list.map((acc) => {
                    const status = statusConfig[acc.status] ?? statusConfig.pending;
                    return (
                      <div
                        key={acc.id}
                        className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg border border-border bg-muted/30"
                      >
                        <div className="flex flex-wrap items-center gap-4">
                          <div>
                            <p className="font-medium">{acc.exam?.title ?? "Exam"}</p>
                            <p className="text-sm text-muted-foreground capitalize">
                              {acc.accommodationType.replace("_", " ")}
                              {acc.timeExtensionMinutes > 0 && ` · ${acc.timeExtensionMinutes} min extension`}
                            </p>
                          </div>
                          <Badge variant={status.variant}>{status.label}</Badge>
                          {acc.status === "approved" && <CheckCircle2 className="h-5 w-5 text-green-600" />}
                          {acc.status === "denied" && <XCircle className="h-5 w-5 text-destructive" />}
                          {acc.status === "pending" && <AlertCircle className="h-5 w-5 text-muted-foreground" />}
                        </div>
                        <div className="text-right text-sm text-muted-foreground">
                          <p>Requested {new Date(acc.createdAt).toLocaleDateString()}</p>
                          {acc.notes && (
                            <p className="mt-1 max-w-xs" title={acc.notes}>
                              {acc.notes}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default StudentAccommodations;
