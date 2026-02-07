import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Clock, Plus, Search, CheckCircle2, XCircle, AlertCircle, Loader2,
} from "lucide-react";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";
import * as api from "@/lib/api";
import type { AccommodationRequest, ApiExam, ApiUser } from "@/lib/api";

const InstructorAccommodations = () => {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const [exams, setExams] = useState<ApiExam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [accommodations, setAccommodations] = useState<AccommodationRequest[]>([]);
  const [students, setStudents] = useState<ApiUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    studentId: "",
    timeExtensionMinutes: 0,
    notes: "",
  });

  useEffect(() => {
    if (accessToken) {
      loadExams();
    }
  }, [accessToken]);

  useEffect(() => {
    if (selectedExamId && accessToken) {
      loadAccommodations();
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

  const loadAccommodations = async () => {
    if (!accessToken || !selectedExamId) return;
    setLoading(true);
    try {
      const list = await api.listExamAccommodations(accessToken, selectedExamId);
      setAccommodations(list);
    } catch (e) {
      toast({
        title: "Failed to load accommodations",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAssignTimeExtension = async () => {
    if (!accessToken || !selectedExamId || !assignForm.studentId || assignForm.timeExtensionMinutes <= 0) {
      toast({
        title: "Invalid input",
        description: "Please enter a student email and a valid time extension.",
        variant: "destructive",
      });
      return;
    }

    try {
      await api.assignTimeExtension(accessToken, selectedExamId, {
        studentEmail: assignForm.studentId, // Using studentId field to store email
        timeExtensionMinutes: assignForm.timeExtensionMinutes,
        notes: assignForm.notes || undefined,
      });
      toast({
        title: "Time extension assigned",
        description: "The accommodation has been successfully assigned.",
      });
      setAssignDialogOpen(false);
      setAssignForm({ studentId: "", timeExtensionMinutes: 0, notes: "" });
      loadAccommodations();
    } catch (e) {
      toast({
        title: "Failed to assign accommodation",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  const filteredAccommodations = accommodations.filter((acc) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    const studentName = acc.student
      ? `${acc.student.firstName} ${acc.student.lastName}`.toLowerCase()
      : "";
    const studentEmail = acc.student?.email?.toLowerCase() || "";
    return studentName.includes(query) || studentEmail.includes(query);
  });

  const selectedExam = exams.find((e) => e.id === selectedExamId);
  const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    pending: { label: "Pending", variant: "outline" },
    approved: { label: "Approved", variant: "default" },
    denied: { label: "Denied", variant: "destructive" },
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
            <h1 className="text-2xl font-bold text-foreground">Accommodation Management</h1>
            <p className="text-muted-foreground">Manage accessibility accommodations and time extensions for students</p>
          </div>
          <div className="flex items-center gap-2">
            <Select value={selectedExamId} onValueChange={setSelectedExamId}>
              <SelectTrigger className="w-64">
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
            <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
              <DialogTrigger asChild>
                <Button className="gradient-primary text-primary-foreground border-0">
                  <Plus className="h-4 w-4 mr-2" /> Assign Accommodation
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Assign Time Extension</DialogTitle>
                  <DialogDescription>
                    Directly assign a time extension to a student for {selectedExam?.title}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="student">Student Email</Label>
                    <Input
                      id="student"
                      placeholder="student@example.com"
                      value={assignForm.studentId}
                      onChange={(e) => setAssignForm({ ...assignForm, studentId: e.target.value })}
                    />
                    <p className="text-xs text-muted-foreground">
                      Enter the student's email address
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="minutes">Time Extension (minutes)</Label>
                    <Input
                      id="minutes"
                      type="number"
                      min="1"
                      placeholder="30"
                      value={assignForm.timeExtensionMinutes || ""}
                      onChange={(e) => setAssignForm({ ...assignForm, timeExtensionMinutes: parseInt(e.target.value) || 0 })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="notes">Notes (optional)</Label>
                    <Textarea
                      id="notes"
                      placeholder="Additional notes about this accommodation..."
                      value={assignForm.notes}
                      onChange={(e) => setAssignForm({ ...assignForm, notes: e.target.value })}
                      rows={3}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setAssignDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleAssignTimeExtension}>
                    Assign Accommodation
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </motion.div>

        {!selectedExamId ? (
          <motion.div variants={fadeInUp}>
            <Card className="card-premium border-0">
              <CardContent className="p-12 text-center">
                <Clock className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="font-semibold text-foreground mb-1">No exam selected</h3>
                <p className="text-sm text-muted-foreground">Please select an exam to manage accommodations</p>
              </CardContent>
            </Card>
          </motion.div>
        ) : (
          <>
            <motion.div variants={fadeInUp} className="flex items-center gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by student name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Badge variant="outline" className="text-sm">
                {filteredAccommodations.length} accommodation{filteredAccommodations.length !== 1 ? "s" : ""}
              </Badge>
            </motion.div>

            <motion.div variants={fadeInUp}>
              <Card className="card-premium border-0">
                <CardHeader><CardTitle className="text-lg">Accommodation Requests</CardTitle></CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : filteredAccommodations.length === 0 ? (
                    <div className="p-12 text-center">
                      <Clock className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                      <h3 className="font-semibold text-foreground mb-1">No accommodations found</h3>
                      <p className="text-sm text-muted-foreground">
                        {searchQuery ? "Try adjusting your search" : "No accommodations have been requested or assigned for this exam"}
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border text-muted-foreground">
                            <th className="text-left py-3 px-2 font-medium">Student</th>
                            <th className="text-left py-3 px-2 font-medium">Type</th>
                            <th className="text-left py-3 px-2 font-medium">Time Extension</th>
                            <th className="text-left py-3 px-2 font-medium">Status</th>
                            <th className="text-left py-3 px-2 font-medium">Notes</th>
                            <th className="text-left py-3 px-2 font-medium">Requested</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredAccommodations.map((acc) => {
                            const status = statusConfig[acc.status] || statusConfig.pending;
                            return (
                              <tr key={acc.id} className="border-b border-border last:border-0 hover:bg-muted/50">
                                <td className="py-3 px-2">
                                  {acc.student ? (
                                    <div>
                                      <p className="font-medium">{acc.student.firstName} {acc.student.lastName}</p>
                                      <p className="text-xs text-muted-foreground">{acc.student.email}</p>
                                    </div>
                                  ) : (
                                    <span className="text-muted-foreground">Unknown</span>
                                  )}
                                </td>
                                <td className="py-3 px-2">
                                  <span className="text-muted-foreground capitalize">{acc.accommodationType.replace("_", " ")}</span>
                                </td>
                                <td className="py-3 px-2">
                                  {acc.timeExtensionMinutes > 0 ? (
                                    <div className="flex items-center gap-1">
                                      <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                                      <span className="font-medium">{acc.timeExtensionMinutes} min</span>
                                    </div>
                                  ) : (
                                    <span className="text-muted-foreground">—</span>
                                  )}
                                </td>
                                <td className="py-3 px-2">
                                  <Badge variant={status.variant}>{status.label}</Badge>
                                </td>
                                <td className="py-3 px-2">
                                  {acc.notes ? (
                                    <p className="text-xs text-muted-foreground max-w-xs truncate" title={acc.notes}>
                                      {acc.notes}
                                    </p>
                                  ) : (
                                    <span className="text-muted-foreground">—</span>
                                  )}
                                </td>
                                <td className="py-3 px-2">
                                  <span className="text-xs text-muted-foreground">
                                    {new Date(acc.createdAt).toLocaleDateString()}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </>
        )}
      </motion.div>
    </DashboardLayout>
  );
};

export default InstructorAccommodations;
