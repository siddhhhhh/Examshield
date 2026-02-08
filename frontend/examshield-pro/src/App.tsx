import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { lazy, Suspense } from "react";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { VerificationRequiredRoute } from "@/components/layout/VerificationRequiredRoute";

const Index = lazy(() => import("./pages/Index"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Settings = lazy(() => import("./pages/Settings"));
const StudentDashboard = lazy(() => import("./pages/student/Dashboard"));
const StudentExams = lazy(() => import("./pages/student/Exams"));
const StudentMockTest = lazy(() => import("./pages/student/MockTest"));
const StudentResults = lazy(() => import("./pages/student/Results"));
const StudentAccommodations = lazy(() => import("./pages/student/Accommodations"));
const InstructorDashboard = lazy(() => import("./pages/instructor/Dashboard"));
const InstructorExams = lazy(() => import("./pages/instructor/Exams"));
const ExamBuilder = lazy(() => import("./pages/instructor/ExamBuilder"));
const QuestionBank = lazy(() => import("./pages/instructor/QuestionBank"));
const LiveMonitor = lazy(() => import("./pages/instructor/Monitor"));
const AuditLogs = lazy(() => import("./pages/instructor/AuditLogs"));
const CourseMaterials = lazy(() => import("./pages/instructor/CourseMaterials"));
const StudentResponses = lazy(() => import("./pages/instructor/StudentResponses"));
const AIQuestionGenerator = lazy(() => import("./pages/instructor/AIQuestionGenerator"));
const EmailStudents = lazy(() => import("./pages/instructor/EmailStudents"));
const OfflineDemo = lazy(() => import("./pages/instructor/OfflineDemo"));
const InstructorAnalytics = lazy(() => import("./pages/instructor/Analytics"));
const InstructorAccommodations = lazy(() => import("./pages/instructor/Accommodations"));
const AdminDashboard = lazy(() => import("./pages/admin/Dashboard"));
const AdminUsers = lazy(() => import("./pages/admin/Users"));
const AdminHealth = lazy(() => import("./pages/admin/Health"));
const AdminBlockchain = lazy(() => import("./pages/admin/Blockchain"));
const TakeExam = lazy(() => import("./pages/exam/TakeExam"));
const ExamComplete = lazy(() => import("./pages/exam/ExamComplete"));
const IDVerification = lazy(() => import("./pages/IDVerification"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

const LoadingFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="text-center">
      <div className="relative w-16 h-16 mx-auto mb-6">
        <div className="absolute inset-0 rounded-2xl gradient-primary opacity-20 animate-ping" />
        <div className="relative w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center">
          <svg className="h-8 w-8 text-primary-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
          </svg>
        </div>
      </div>
      <p className="text-sm font-medium text-muted-foreground">Loading ExamShield...</p>
    </div>
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Shared protected */}
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />

            {/* Student routes */}
            <Route path="/student/dashboard" element={<ProtectedRoute allowedRoles={["student"]}><StudentDashboard /></ProtectedRoute>} />
            <Route path="/student/exams" element={<ProtectedRoute allowedRoles={["student"]}><StudentExams /></ProtectedRoute>} />
            <Route path="/student/mock-test" element={<ProtectedRoute allowedRoles={["student"]}><StudentMockTest /></ProtectedRoute>} />
            <Route path="/student/results" element={<ProtectedRoute allowedRoles={["student"]}><StudentResults /></ProtectedRoute>} />
            <Route path="/student/accommodations" element={<ProtectedRoute allowedRoles={["student"]}><StudentAccommodations /></ProtectedRoute>} />

            {/* Instructor routes */}
            <Route path="/instructor/dashboard" element={<ProtectedRoute allowedRoles={["instructor"]}><InstructorDashboard /></ProtectedRoute>} />
            <Route path="/instructor/exams" element={<ProtectedRoute allowedRoles={["instructor"]}><InstructorExams /></ProtectedRoute>} />
            <Route path="/instructor/exams/new" element={<ProtectedRoute allowedRoles={["instructor"]}><ExamBuilder /></ProtectedRoute>} />
            <Route path="/instructor/questions" element={<ProtectedRoute allowedRoles={["instructor"]}><QuestionBank /></ProtectedRoute>} />
            <Route path="/instructor/monitor" element={<ProtectedRoute allowedRoles={["instructor"]}><LiveMonitor /></ProtectedRoute>} />
            <Route path="/instructor/audit" element={<ProtectedRoute allowedRoles={["instructor"]}><AuditLogs /></ProtectedRoute>} />
            <Route path="/instructor/materials" element={<ProtectedRoute allowedRoles={["instructor"]}><CourseMaterials /></ProtectedRoute>} />
            <Route path="/instructor/responses" element={<ProtectedRoute allowedRoles={["instructor"]}><StudentResponses /></ProtectedRoute>} />
            <Route path="/instructor/ai-generator" element={<ProtectedRoute allowedRoles={["instructor"]}><AIQuestionGenerator /></ProtectedRoute>} />
             <Route path="/instructor/email-students" element={<ProtectedRoute allowedRoles={["instructor", "admin"]}><EmailStudents /></ProtectedRoute>} />

            {/* Admin routes */}
            <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={["admin"]}><AdminDashboard /></ProtectedRoute>} />
            <Route path="/admin/users" element={<ProtectedRoute allowedRoles={["admin"]}><AdminUsers /></ProtectedRoute>} />
            <Route path="/admin/health" element={<ProtectedRoute allowedRoles={["admin"]}><AdminHealth /></ProtectedRoute>} />
            <Route path="/admin/blockchain" element={<ProtectedRoute allowedRoles={["admin"]}><AdminBlockchain /></ProtectedRoute>} />
            <Route path="/admin/offline-demo" element={<ProtectedRoute allowedRoles={["admin"]}><OfflineDemo /></ProtectedRoute>} />
            <Route path="/instructor/email-students" element={<ProtectedRoute allowedRoles={["instructor", "admin"]}><EmailStudents /></ProtectedRoute>} />
            <Route path="/instructor/analytics" element={<ProtectedRoute allowedRoles={["instructor"]}><InstructorAnalytics /></ProtectedRoute>} />
            <Route path="/instructor/accommodations" element={<ProtectedRoute allowedRoles={["instructor", "admin"]}><InstructorAccommodations /></ProtectedRoute>} />

            {/* ID Verification route - must complete before exam */}
            <Route path="/exam/:id/verify-id" element={<ProtectedRoute><IDVerification /></ProtectedRoute>} />
            
            {/* Exam routes (any authenticated user) - ID verification required */}
            <Route path="/exam/:id" element={<ProtectedRoute><VerificationRequiredRoute><TakeExam /></VerificationRequiredRoute></ProtectedRoute>} />
            <Route path="/exam/:id/complete" element={<ProtectedRoute><ExamComplete /></ProtectedRoute>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
