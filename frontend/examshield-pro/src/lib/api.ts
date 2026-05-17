/**
 * API base URL and auth helpers for backend integration.
 * Set VITE_API_URL in .env (e.g. http://localhost:3000) or it defaults to same origin.
 */
const getBaseUrl = (): string => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/$/, "");
  }
  return "";
};

const API_BASE = getBaseUrl();
const AUTH_PREFIX = `${API_BASE}/api/v1/auth`;

export type UserRole = "student" | "instructor" | "admin";

/** User shape returned by backend auth (register/login/me) */
export interface ApiUser {
  id: string;
  email: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  studentProfile?: { id: string; userId: string; studentId: string } | null;
}

/** Standard API response envelope from backend */
export interface ApiResponse<T> {
  success?: boolean;
  statusCode?: number;
  message?: string;
  data: T;
}

/** Login request (role is sent so backend can enforce role-based login) */
export interface LoginPayload {
  email: string;
  password: string;
  role?: UserRole;
}

/** Register request - backend expects firstName, lastName, email, password, role, optional studentId */
export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: UserRole;
  studentId?: string;
}

/** Auth response (login/register) */
export interface AuthResponseData {
  user: ApiUser;
  accessToken: string;
  refreshToken: string;
}

const getAuthHeaders = (accessToken: string | null | undefined): HeadersInit => {
  const headers: HeadersInit = { "Content-Type": "application/json" };
  const token = typeof accessToken === "string" ? accessToken.trim() : "";
  if (token) {
    (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
  }
  return headers;
};

async function request<T>(
  url: string,
  options: RequestInit
): Promise<ApiResponse<T>> {
  let res: Response;
  try {
    res = await fetch(url, options);
  } catch (e) {
    const msg =
      e instanceof TypeError && e.message?.toLowerCase().includes("fetch")
        ? `Cannot reach server at ${API_BASE || "backend"}. Is it running? Check VITE_API_URL (e.g. http://localhost:3000).`
        : e instanceof Error
          ? e.message
          : "Network error";
    throw new Error(msg);
  }
  let json: ApiResponse<T> & { message?: string; error?: { message?: string } };
  try {
    json = await res.json();
  } catch {
    throw new Error(res.ok ? "Invalid response" : `Request failed (${res.status})`);
  }
  if (!res.ok) {
    const msg = json?.error?.message ?? json?.message ?? `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return json;
}

/**
 * Login: POST /api/v1/auth/login
 */
export async function login(
  payload: LoginPayload
): Promise<ApiResponse<AuthResponseData>> {
  return request<AuthResponseData>(`${AUTH_PREFIX}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
}

/**
 * Register: POST /api/v1/auth/register
 */
export async function register(
  payload: RegisterPayload
): Promise<ApiResponse<AuthResponseData>> {
  return request<AuthResponseData>(`${AUTH_PREFIX}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
}

/**
 * Logout: POST /api/v1/auth/logout (requires Bearer token)
 */
export async function logout(accessToken: string): Promise<void> {
  const res = await fetch(`${AUTH_PREFIX}/logout`, {
    method: "POST",
    headers: getAuthHeaders(accessToken),
    credentials: "include",
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json?.message ?? "Logout failed");
  }
}

/**
 * Get current user: GET /api/v1/auth/me
 */
export async function getCurrentUser(
  accessToken: string
): Promise<ApiResponse<ApiUser>> {
  const res = await fetch(`${AUTH_PREFIX}/me`, {
    method: "GET",
    headers: getAuthHeaders(accessToken),
    credentials: "include",
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.message ?? "Failed to fetch user");
  }
  return json;
}

/**
 * Refresh access token: POST /api/v1/auth/refresh-token (body or cookie)
 */
export async function refreshToken(
  refreshTokenValue?: string
): Promise<ApiResponse<{ accessToken: string; refreshToken: string }>> {
  const res = await fetch(`${AUTH_PREFIX}/refresh-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: refreshTokenValue ? JSON.stringify({ refreshToken: refreshTokenValue }) : undefined,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.message ?? "Token refresh failed");
  }
  return json;
}

/** Export for use by other API modules (exams, attempts, etc.) */
export function authHeaders(accessToken: string | null): HeadersInit {
  const headers: HeadersInit = { "Content-Type": "application/json" };
  if (accessToken) {
    (headers as Record<string, string>)["Authorization"] = `Bearer ${accessToken}`;
  }
  return headers;
}

const API_V1 = `${API_BASE}/api/v1`;

function requireToken(accessToken: string | null | undefined): asserts accessToken is string {
  const t = typeof accessToken === "string" ? accessToken.trim() : "";
  if (!t) {
    throw new Error("Authentication required. Please sign in again.");
  }
}

async function apiGet<T>(path: string, accessToken: string): Promise<T> {
  requireToken(accessToken);
  const res = await fetch(`${API_V1}${path}`, {
    method: "GET",
    headers: getAuthHeaders(accessToken),
    credentials: "include",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (json as { error?: { message?: string }; message?: string })?.error?.message ?? (json as { message?: string })?.message ?? `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return (json as ApiResponse<T>).data ?? json;
}

async function apiPost<T>(path: string, accessToken: string, body: unknown): Promise<T> {
  requireToken(accessToken);
  const res = await fetch(`${API_V1}${path}`, {
    method: "POST",
    headers: getAuthHeaders(accessToken),
    credentials: "include",
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (json as { error?: { message?: string }; message?: string })?.error?.message ?? (json as { message?: string })?.message ?? `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return (json as ApiResponse<T>).data ?? json;
}

async function apiPatch<T>(path: string, accessToken: string, body: unknown): Promise<T> {
  requireToken(accessToken);
  const res = await fetch(`${API_V1}${path}`, {
    method: "PATCH",
    headers: getAuthHeaders(accessToken),
    credentials: "include",
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (json as { error?: { message?: string }; message?: string })?.error?.message ?? (json as { message?: string })?.message ?? `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return (json as ApiResponse<T>).data ?? json;
}

async function apiDelete(path: string, accessToken: string): Promise<void> {
  requireToken(accessToken);
  const res = await fetch(`${API_V1}${path}`, {
    method: "DELETE",
    headers: getAuthHeaders(accessToken),
    credentials: "include",
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    const msg = (json as { error?: { message?: string }; message?: string })?.error?.message ?? (json as { message?: string })?.message ?? `Request failed (${res.status})`;
    throw new Error(msg);
  }
}

// --- Exam API ---
export type DeliveryMode = "fixed" | "random_pool" | "adaptive";

export interface AdaptiveConfig {
  minQuestions?: number;
  maxQuestions?: number;
  targetStandardError?: number;
  startDifficulty?: number;
}

export interface ApiExam {
  id: string;
  title: string;
  description: string | null;
  createdById: string;
  durationMinutes: number;
  startTime: string;
  endTime: string;
  gracePeriodMinutes: number;
  isPublished: boolean;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  passingScore: number | null;
  maxAttempts: number;
  settings: Record<string, unknown>;
  deliveryMode?: DeliveryMode;
  adaptiveConfig?: AdaptiveConfig;
  createdAt: string;
  updatedAt: string;
  createdBy?: { id: string; firstName: string; lastName: string; email?: string };
}

export interface CreateExamPayload {
  title: string;
  description?: string;
  durationMinutes: number;
  startTime: string;
  endTime: string;
  gracePeriodMinutes?: number;
  randomizeQuestions?: boolean;
  randomizeOptions?: boolean;
  passingScore?: number | null;
  maxAttempts?: number;
  settings?: Record<string, unknown>;
  deliveryMode?: DeliveryMode;
  adaptiveConfig?: AdaptiveConfig;
}

export interface UpdateExamPayload extends Partial<CreateExamPayload> {
  isPublished?: boolean;
}

export interface ExamQuestionItem {
  id: string;
  examId: string;
  questionId: string;
  orderIndex: number;
  pointsOverride: number | null;
  question: {
    id: string;
    questionBankId: string;
    questionText: string;
    questionType: string;
    difficultyLevel: number | null;
    points: number;
    options: unknown;
    metadata: unknown;
    correctAnswer?: unknown;
  } | null;
}

/** Response item from GET /exams — for students includes listType, questionCount, inProgressAttemptId, completedAttempts */
export interface ListExamItem extends ApiExam {
  listType?: "available" | "upcoming" | "ended";
  questionCount?: number;
  inProgressAttemptId?: string | null;
  completedAttempts?: number;
}

export async function listExams(accessToken: string): Promise<ListExamItem[]> {
  const list = await apiGet<ListExamItem[]>("/exams", accessToken);
  return Array.isArray(list) ? list : [];
}

export async function createExam(accessToken: string, payload: CreateExamPayload): Promise<ApiExam> {
  return apiPost<ApiExam>("/exams", accessToken, payload);
}

export async function getExam(accessToken: string, id: string): Promise<ApiExam> {
  return apiGet<ApiExam>(`/exams/${id}`, accessToken);
}

export async function updateExam(accessToken: string, id: string, payload: UpdateExamPayload): Promise<ApiExam> {
  return apiPatch<ApiExam>(`/exams/${id}`, accessToken, payload);
}

// --- CAT / IRT ---

export interface AdaptiveNextQuestionDone {
  done: true;
  abilityEstimate: number;
  abilityStandardError: number | null;
  deliveredCount: number;
  responseCount?: number;
  reason: "precision_reached" | "max_questions" | "pool_exhausted" | "no_items";
}

export interface AdaptiveNextQuestionItem {
  done: false;
  deliveredCount: number;
  abilityEstimate: number;
  abilityStandardError: number | null;
  information: number;
  question: {
    id: string;
    questionText: string;
    questionType: string;
    difficultyLevel: number | null;
    points: number;
    options: unknown;
    metadata: Record<string, unknown>;
  };
}

export type AdaptiveNextQuestionResponse = AdaptiveNextQuestionDone | AdaptiveNextQuestionItem;

export async function getAdaptiveNextQuestion(
  accessToken: string,
  attemptId: string
): Promise<AdaptiveNextQuestionResponse> {
  return apiGet<AdaptiveNextQuestionResponse>(`/attempts/${attemptId}/next-question`, accessToken);
}

export interface CalibrateExamResult {
  examId: string;
  calibrated: number;
  skipped: number;
  items: Array<{ questionId: string; b: number; a: number; n: number; p: number }>;
  calibratedAt?: string;
}

export async function calibrateExam(
  accessToken: string,
  examId: string,
  opts?: { minResponses?: number }
): Promise<CalibrateExamResult> {
  return apiPost<CalibrateExamResult>(`/exams/${examId}/calibrate`, accessToken, opts ?? {});
}

export async function deleteExam(accessToken: string, id: string): Promise<void> {
  return apiDelete(`/exams/${id}`, accessToken);
}

export interface AttachQuestionItem {
  questionId: string;
  orderIndex?: number;
  pointsOverride?: number | null;
}

export async function listExamQuestions(accessToken: string, examId: string): Promise<ExamQuestionItem[]> {
  return apiGet<ExamQuestionItem[]>(`/exams/${examId}/questions`, accessToken);
}

export async function attachExamQuestions(
  accessToken: string,
  examId: string,
  items: AttachQuestionItem[]
): Promise<unknown[]> {
  return apiPost<unknown[]>(`/exams/${examId}/questions`, accessToken, items);
}

// --- Question Bank API ---
export interface ApiQuestionBank {
  id: string;
  name: string;
  description: string | null;
  createdById: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy?: { id: string; firstName: string; lastName: string; email?: string };
}

export async function listQuestionBanks(accessToken: string): Promise<ApiQuestionBank[]> {
  return apiGet<ApiQuestionBank[]>("/question-banks", accessToken);
}

export async function createQuestionBank(
  accessToken: string,
  payload: { name: string; description?: string }
): Promise<ApiQuestionBank> {
  return apiPost<ApiQuestionBank>("/question-banks", accessToken, payload);
}

export async function getQuestionBank(accessToken: string, id: string): Promise<ApiQuestionBank> {
  return apiGet<ApiQuestionBank>(`/question-banks/${id}`, accessToken);
}

export async function updateQuestionBank(
  accessToken: string,
  id: string,
  payload: { name?: string; description?: string; isPublished?: boolean }
): Promise<ApiQuestionBank> {
  return apiPatch<ApiQuestionBank>(`/question-banks/${id}`, accessToken, payload);
}

export async function deleteQuestionBank(accessToken: string, id: string): Promise<void> {
  return apiDelete(`/question-banks/${id}`, accessToken);
}

export interface ApiRubricCriterion {
  criterion: string;
  description: string;
  maxPoints: number;
}

export interface ApiQuestion {
  id: string;
  questionBankId: string;
  questionText: string;
  questionType: string;
  difficultyLevel: number | null;
  points: number;
  options: unknown;
  correctAnswer: unknown;
  metadata: Record<string, unknown>;
  rubric?: ApiRubricCriterion[] | null;
  createdAt: string;
  updatedAt: string;
  questionBank?: { id: string; name: string };
}

export interface ListQuestionsInBankResponse {
  questions: ApiQuestion[];
  total: number;
  page: number;
  limit: number;
}

export async function listQuestionsInBank(
  accessToken: string,
  bankId: string,
  params?: { type?: string; difficulty?: number; page?: number; limit?: number }
): Promise<ListQuestionsInBankResponse> {
  const sp = new URLSearchParams();
  if (params?.type) sp.set("type", params.type);
  if (params?.difficulty != null) sp.set("difficulty", String(params.difficulty));
  if (params?.page != null) sp.set("page", String(params.page));
  if (params?.limit != null) sp.set("limit", String(params.limit));
  const q = sp.toString();
  return apiGet<ListQuestionsInBankResponse>(`/question-banks/${bankId}/questions${q ? `?${q}` : ""}`, accessToken);
}

export interface ListQuestionsResponse {
  questions: ApiQuestion[];
  total: number;
  page: number;
  limit: number;
}

export async function listQuestions(
  accessToken: string,
  params?: { questionBankId?: string; type?: string; difficulty?: number; page?: number; limit?: number }
): Promise<ListQuestionsResponse> {
  const sp = new URLSearchParams();
  if (params?.questionBankId) sp.set("questionBankId", params.questionBankId);
  if (params?.type) sp.set("type", params.type);
  if (params?.difficulty != null) sp.set("difficulty", String(params.difficulty));
  if (params?.page != null) sp.set("page", String(params.page));
  if (params?.limit != null) sp.set("limit", String(params.limit));
  const q = sp.toString();
  return apiGet<ListQuestionsResponse>(`/questions${q ? `?${q}` : ""}`, accessToken);
}

export interface CreateQuestionPayload {
  questionBankId: string;
  questionText: string;
  questionType: string;
  difficultyLevel?: number | null;
  points?: number;
  options?: unknown;
  correctAnswer?: unknown;
  metadata?: unknown;
  rubric?: ApiRubricCriterion[] | null;
}

export async function createQuestion(accessToken: string, payload: CreateQuestionPayload): Promise<ApiQuestion> {
  return apiPost<ApiQuestion>("/questions", accessToken, payload);
}

export async function getQuestion(accessToken: string, id: string): Promise<ApiQuestion> {
  return apiGet<ApiQuestion>(`/questions/${id}`, accessToken);
}

export async function updateQuestion(
  accessToken: string,
  id: string,
  payload: Partial<CreateQuestionPayload>
): Promise<ApiQuestion> {
  return apiPatch<ApiQuestion>(`/questions/${id}`, accessToken, payload);
}

export async function deleteQuestion(accessToken: string, id: string): Promise<void> {
  return apiDelete(`/questions/${id}`, accessToken);
}

export interface ApiEmailSchedule {
  id: string;
  createdById: string;
  cronExpression: string;
  subject: string;
  body: string;
  examId: string | null;
  isActive: boolean;
  lastRunAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy?: { id: string; firstName: string; lastName: string; email: string };
  exam?: { id: string; title: string } | null;
}

export interface ListEmailSchedulesResponse {
  schedules: ApiEmailSchedule[];
  emailConfigured: boolean;
}

export async function listEmailSchedules(accessToken: string): Promise<ListEmailSchedulesResponse> {
  const res = await fetch(`${API_V1}/email-schedules`, {
    method: "GET",
    headers: getAuthHeaders(accessToken),
    credentials: "include",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (json as { error?: { message?: string }; message?: string })?.error?.message ?? (json as { message?: string })?.message ?? `Request failed (${res.status})`;
    throw new Error(msg);
  }
  const data = (json as ApiResponse<ListEmailSchedulesResponse>).data;
  return data ?? { schedules: [], emailConfigured: false };
}

export async function createEmailSchedule(
  accessToken: string,
  payload: { cronExpression: string; subject: string; body: string; examId: string }
): Promise<ApiEmailSchedule> {
  return apiPost<ApiEmailSchedule>("/email-schedules", accessToken, payload);
}

export async function getEmailSchedule(accessToken: string, id: string): Promise<ApiEmailSchedule> {
  return apiGet<ApiEmailSchedule>(`/email-schedules/${id}`, accessToken);
}

export async function updateEmailSchedule(
  accessToken: string,
  id: string,
  payload: { cronExpression?: string; subject?: string; body?: string; examId?: string | null; isActive?: boolean }
): Promise<ApiEmailSchedule> {
  return apiPatch<ApiEmailSchedule>(`/email-schedules/${id}`, accessToken, payload);
}

export async function deleteEmailSchedule(accessToken: string, id: string): Promise<void> {
  return apiDelete(`/email-schedules/${id}`, accessToken);
}

export async function runEmailScheduleNow(accessToken: string, id: string): Promise<void> {
  await apiPost(`/email-schedules/${id}/run-now`, accessToken, {});
}

// --- Analytics & Reporting API ---
export interface ExamAnalytics {
  overview: {
    totalAttempts: number;
    completedAttempts: number;
    inProgressAttempts: number;
    notStartedAttempts: number;
    completionRate: number;
  };
  scores: {
    averageScore: number | null;
    medianScore: number | null;
    minScore: number | null;
    maxScore: number | null;
    passRate: number | null;
    passingScore: number | null;
  };
  systemReliability: {
    syncFailures: number;
    recoveryEvents: number;
    integrityViolations: number;
    connectionIssues: number;
    syncSuccessRate: number;
  };
  studentPerformance: Array<{
    attemptId: string;
    studentId: string;
    student: { id: string; firstName: string; lastName: string; email: string };
    status: string;
    score: number;
    maxScore: number;
    percentage: number;
    submittedAt: string | null;
    hasViolations: boolean;
    violationCount: number;
    syncFailureCount: number;
  }>;
}

export interface ExamSummary {
  id: string;
  examId: string;
  attemptId: string;
  completionRate: number | null;
  averageScore: number | null;
  medianScore: number | null;
  passRate: number | null;
  totalAttempts: number;
  completedAttempts: number;
  inProgressAttempts: number;
  recoveryEvents: number;
  syncFailures: number;
  integrityViolations: number;
  connectionIssues: number;
  auditLogSummary: {
    totalEvents: number;
    eventTypes: Record<string, number>;
    averageEventsPerAttempt: number;
  };
  systemReliabilityMetrics: {
    syncSuccessRate: number;
    averageRecoveryEventsPerAttempt: number;
    integrityViolationRate: number;
    connectionStabilityRate: number;
  };
  generatedAt: string;
  createdAt: string;
  updatedAt: string;
}

export async function getExamAnalytics(accessToken: string, examId: string): Promise<ExamAnalytics> {
  return apiGet<ExamAnalytics>(`/exams/${examId}/analytics`, accessToken);
}

export interface QuestionStatsRow {
  questionId: string;
  examId: string;
  orderIndex: number;
  questionText: string | null;
  questionType: string | null;
  totalAttempts: number;
  correctAttempts: number;
  averageTimeSeconds: number | null;
  difficultyIndex: number | null;     // IRT b
  discriminationIndex: number | null; // IRT a
  calibratedAt: string | null;
}

export async function getExamQuestionStatistics(
  accessToken: string,
  examId: string
): Promise<QuestionStatsRow[]> {
  return apiGet<QuestionStatsRow[]>(`/exams/${examId}/question-statistics`, accessToken);
}

export interface ExamScore {
  attemptId: string;
  studentId: string;
  student: { id: string; firstName: string; lastName: string; email: string };
  attemptNumber: number;
  status: string;
  score: number | null;
  maxScore: number | null;
  percentage: number | null;
  submittedAt: string | null;
  createdAt: string;
}

export async function getExamScores(accessToken: string, examId: string): Promise<ExamScore[]> {
  return apiGet<ExamScore[]>(`/exams/${examId}/scores`, accessToken);
}

export async function getExamSummary(accessToken: string, examId: string): Promise<ExamSummary> {
  return apiGet<ExamSummary>(`/exams/${examId}/summary`, accessToken);
}

export async function generateExamSummary(accessToken: string, examId: string, attemptId?: string): Promise<ExamSummary> {
  return apiPost<ExamSummary>(`/exams/${examId}/summary/generate`, accessToken, { attemptId });
}

// --- Accommodation API ---
export interface AccommodationRequest {
  id: string;
  studentId: string;
  examId: string;
  accommodationType: string;
  timeExtensionMinutes: number;
  specialRequirements: Record<string, unknown>;
  status: "pending" | "approved" | "denied";
  approvedById: string | null;
  approvedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  student?: { id: string; firstName: string; lastName: string; email: string };
  exam?: { id: string; title: string; startTime?: string; endTime?: string };
}

/** Student: list my accommodation requests (GET /api/v1/accommodations) */
export async function listMyAccommodations(accessToken: string): Promise<AccommodationRequest[]> {
  const list = await apiGet<AccommodationRequest[]>("/accommodations", accessToken);
  return Array.isArray(list) ? list : [];
}

/** Student: request accommodation for an exam (POST /api/v1/exams/:examId/accommodations) */
export async function requestAccommodation(
  accessToken: string,
  examId: string,
  payload: { accommodationType?: string; timeExtensionMinutes?: number; specialRequirements?: Record<string, unknown> }
): Promise<AccommodationRequest> {
  return apiPost<AccommodationRequest>(`/exams/${examId}/accommodations`, accessToken, payload);
}

/** Instructor: list accommodations for an exam (GET /api/v1/exams/:examId/accommodations) */
export async function listExamAccommodations(accessToken: string, examId: string): Promise<AccommodationRequest[]> {
  return apiGet<AccommodationRequest[]>(`/exams/${examId}/accommodations`, accessToken);
}

/** Instructor: approve or deny a request (PATCH /api/v1/accommodations/:id) */
export async function updateAccommodation(
  accessToken: string,
  id: string,
  payload: { status: "approved" | "denied"; notes?: string }
): Promise<AccommodationRequest> {
  return apiPatch<AccommodationRequest>(`/accommodations/${id}`, accessToken, payload);
}

/** Instructor: directly assign time extension (POST /api/v1/exams/:examId/accommodations/assign) */
export async function assignTimeExtension(
  accessToken: string,
  examId: string,
  payload: { studentId?: string; studentEmail?: string; timeExtensionMinutes: number; notes?: string }
): Promise<AccommodationRequest> {
  return apiPost<AccommodationRequest>(`/exams/${examId}/accommodations/assign`, accessToken, payload);
}

// --- Violations API ---
export interface IntegrityViolation {
  id: string;
  attemptId: string;
  violationType: string;
  severity: "low" | "medium" | "high" | "critical";
  details: Record<string, unknown>;
  autoDetected: boolean;
  reviewed: boolean;
  reviewedById: string | null;
  reviewedAt: string | null;
  actionTaken: string | null;
  createdAt: string;
  attempt?: { studentId: string; examId: string };
}

export async function listViolationsForExam(accessToken: string, examId: string): Promise<IntegrityViolation[]> {
  return apiGet<IntegrityViolation[]>(`/exams/${examId}/violations`, accessToken);
}

export async function listViolationsForAttempt(accessToken: string, attemptId: string): Promise<IntegrityViolation[]> {
  return apiGet<IntegrityViolation[]>(`/attempts/${attemptId}/violations`, accessToken);
}

export async function reviewViolation(
  accessToken: string,
  violationId: string,
  payload: { reviewed?: boolean; actionTaken?: string; notes?: string }
): Promise<IntegrityViolation> {
  return apiPatch<IntegrityViolation>(`/violations/${violationId}`, accessToken, payload);
}

// --- Audit Logs API ---
export interface AuditLog {
  id: string;
  attemptId: string;
  eventType: string;
  eventData: Record<string, unknown>;
  clientTimestamp: string | null;
  serverTimestamp: string;
  ipAddress: string | null;
  userAgent: string | null;
  previousLogHash: string | null;
  logHash: string;
  createdAt: string;
}

export interface AuditChainVerification {
  valid: boolean;
  firstBrokenIndex?: number;
  logId?: string;
}

export async function listAuditLogs(accessToken: string, attemptId: string): Promise<AuditLog[]> {
  return apiGet<AuditLog[]>(`/attempts/${attemptId}/audit`, accessToken);
}

export async function verifyAuditChain(accessToken: string, attemptId: string): Promise<AuditChainVerification> {
  return apiGet<AuditChainVerification>(`/attempts/${attemptId}/verify-audit`, accessToken);
}

// --- Monitoring API ---
export interface ExamAttemptForMonitoring {
  attemptId: string;
  studentId: string;
  student: { id: string; firstName: string; lastName: string; email: string };
  attemptNumber: number;
  status: string;
  serverStartTime: string | null;
  serverSubmitTime: string | null;
  lastCheckpointTime: string | null;
  score: number;
  maxScore: number;
  percentage: number;
  questionsAnswered: number;
  violationCount: number;
  connectionIssues: number;
  tamperDetected: boolean;
}

export interface GetExamAttemptsResponse {
  attempts: ExamAttemptForMonitoring[];
  totalExamQuestions: number;
}

export async function getExamAttempts(accessToken: string, examId: string): Promise<GetExamAttemptsResponse> {
  return apiGet<GetExamAttemptsResponse>(`/exams/${examId}/attempts`, accessToken);
}

// --- Grading API ---
export interface AttemptResult {
  id: string;
  examId: string;
  exam: { id: string; title: string; createdById: string };
  studentId: string;
  student: { id: string; firstName: string; lastName: string; email: string };
  status: string;
  score: number | null;
  maxScore: number | null;
  percentage: number | null;
  serverSubmitTime: string | null;
  answers: Array<{
    id: string;
    questionId: string;
    questionText: string | null;
    questionType: string | null;
    points: number | null;
    answerText: string | null;
    answerData: unknown;
    isCorrect: boolean | null;
    pointsAwarded: number | null;
    feedback: string | null;
  }>;
}

export async function getAttemptResult(accessToken: string, attemptId: string): Promise<AttemptResult> {
  return apiGet<AttemptResult>(`/attempts/${attemptId}/result`, accessToken);
}

export async function manualGradeAnswer(
  accessToken: string,
  answerId: string,
  payload: { pointsAwarded?: number; feedback?: string; isCorrect?: boolean }
): Promise<unknown> {
  return apiPatch(`/answers/${answerId}`, accessToken, payload);
}

// --- AI Grading ---

export interface AIGradeCriterionScore {
  criterion: string;
  points: number;
  maxPoints: number;
  reasoning: string;
}

export interface AIGradeSuggestion {
  id: string;
  answerId: string;
  model: string;
  suggestedPoints: number;
  maxPoints: number;
  suggestedFeedback: string;
  perCriterionScores: AIGradeCriterionScore[];
  confidence: number | null;
  errorMessage: string | null;
  acceptedById: string | null;
  acceptedAt: string | null;
  createdAt: string;
}

export async function generateAIGradeForAnswer(
  accessToken: string,
  answerId: string
): Promise<AIGradeSuggestion> {
  return apiPost<AIGradeSuggestion>(`/grading/answers/${answerId}/ai-grade`, accessToken, {});
}

export async function listAIGradeSuggestions(
  accessToken: string,
  answerId: string
): Promise<AIGradeSuggestion[]> {
  return apiGet<AIGradeSuggestion[]>(`/grading/answers/${answerId}/ai-suggestions`, accessToken);
}

export async function bulkAIGradeAttempt(
  accessToken: string,
  attemptId: string
): Promise<{ attemptId: string; results: Array<{ answerId: string; suggestionId?: string; status: "ok" | "error"; confidence?: number; error?: string }> }> {
  return apiPost(`/grading/attempts/${attemptId}/ai-grade`, accessToken, {});
}

export async function acceptAIGrade(
  accessToken: string,
  suggestionId: string,
  override?: { pointsAwarded?: number; feedback?: string }
): Promise<{ score: number; maxScore: number; percentage: number; suggestionId: string; answerId: string }> {
  return apiPost(`/grading/ai-suggestions/${suggestionId}/accept`, accessToken, override ?? {});
}

// --- Attempts API (student exam flow) ---
export interface ApiAttempt {
  id: string;
  examId: string;
  studentId: string;
  attemptNumber: number;
  status: "in_progress" | "submitted" | "auto_submitted" | "graded";
  serverStartTime: string;
  serverSubmitTime: string | null;
  allocatedDurationMinutes: number;
  timeExtensionsMinutes: number;
  lastCheckpointTime: string | null;
  checkpointData: unknown;
  exam?: ApiExam & { gracePeriodMinutes?: number };
}

export interface AvailableExam extends ApiExam {
  questionCount?: number;
  inProgressAttemptId?: string | null;
}

export interface UpcomingExam extends ApiExam {
  questionCount?: number;
  completedAttempts?: number;
}

export interface InProgressAttemptResponse {
  attempt: ApiAttempt;
  checkpoint: { lastCheckpointTime: string | null; checkpointData: unknown };
  remainingSeconds: number;
  serverTime: string;
}

export interface AttemptQuestionItem {
  questionId: string;
  orderIndex: number;
  pointsOverride: number | null;
  question: {
    id: string;
    questionText: string;
    questionType: string;
    difficultyLevel: number | null;
    points: number;
    options: unknown;
    metadata: unknown;
  };
}

export async function getAvailableExams(accessToken: string): Promise<AvailableExam[]> {
  const list = await apiGet<AvailableExam[]>("/attempts/available-exams", accessToken);
  return Array.isArray(list) ? list : [];
}

export async function getUpcomingExams(accessToken: string): Promise<UpcomingExam[]> {
  const list = await apiGet<UpcomingExam[]>("/attempts/upcoming-exams", accessToken);
  return Array.isArray(list) ? list : [];
}

export async function getInProgressAttempt(
  accessToken: string,
  examId: string
): Promise<InProgressAttemptResponse | null> {
  const data = await apiGet<InProgressAttemptResponse | null>(
    `/attempts/in-progress?examId=${encodeURIComponent(examId)}`,
    accessToken
  );
  return data ?? null;
}

export async function getServerTime(accessToken: string): Promise<{ serverTime: string }> {
  return apiGet<{ serverTime: string }>("/attempts/server-time", accessToken);
}

export async function startAttempt(accessToken: string, examId: string): Promise<ApiAttempt> {
  return apiPost<ApiAttempt>(`/attempts/${examId}/start`, accessToken, {});
}

export async function getAttempt(accessToken: string, attemptId: string): Promise<ApiAttempt> {
  return apiGet<ApiAttempt>(`/attempts/${attemptId}`, accessToken);
}

export async function submitAttempt(accessToken: string, attemptId: string): Promise<void> {
  await apiPost(`/attempts/${attemptId}/submit`, accessToken, {});
}

export async function getAttemptQuestions(
  accessToken: string,
  attemptId: string
): Promise<AttemptQuestionItem[]> {
  const list = await apiGet<AttemptQuestionItem[]>(`/attempts/${attemptId}/questions`, accessToken);
  return Array.isArray(list) ? list : [];
}

export async function getRemainingTime(
  accessToken: string,
  attemptId: string
): Promise<{ remainingSeconds: number; serverTime: string; expiresAt: string }> {
  return apiGet(`/attempts/${attemptId}/remaining-time`, accessToken);
}

export async function saveCheckpoint(
  accessToken: string,
  attemptId: string,
  checkpointData: Record<string, unknown>
): Promise<{ lastCheckpointTime: string }> {
  return apiPost(`/attempts/${attemptId}/checkpoint`, accessToken, { checkpointData });
}

export async function reportConnectionEvent(
  accessToken: string,
  attemptId: string,
  eventType: "disconnect" | "reconnect",
  clientTimestamp?: string
): Promise<void> {
  await apiPost(`/attempts/${attemptId}/connection-event`, accessToken, {
    eventType,
    clientTimestamp,
  });
}

export async function getMyAttempts(
  accessToken: string
): Promise<{ id: string; examId: string; examTitle: string | null; status: string; serverStartTime: string; serverSubmitTime: string | null; score: number | null; maxScore: number | null; percentage: number | null }[]> {
  return apiGet(`/attempts/my-attempts`, accessToken);
}

export async function getMyAttemptsForExam(
  accessToken: string,
  examId: string
): Promise<{ id: string; attemptNumber: number; status: string; serverStartTime: string; serverSubmitTime: string | null; score: number | null; maxScore: number | null; percentage: number | null }[]> {
  return apiGet(`/attempts/exam/${examId}/my-attempts`, accessToken);
}

// --- Answers API (during attempt) ---
export interface SaveAnswerPayload {
  questionId: string;
  version: number;
  answerText?: string | null;
  answerData?: unknown;
  clientTimestamp?: string;
}

export async function saveAnswer(
  accessToken: string,
  attemptId: string,
  payload: SaveAnswerPayload
): Promise<unknown> {
  return apiPost(`/attempts/${attemptId}/answers`, accessToken, payload);
}

export interface BatchSyncAnswerItem {
  questionId: string;
  version: number;
  answerText?: string | null;
  answerData?: unknown;
  clientTimestamp?: string;
}

export async function batchSyncAnswers(
  accessToken: string,
  attemptId: string,
  answers: BatchSyncAnswerItem[]
): Promise<{ accepted: { questionId: string; version: number }[]; rejected: unknown[] }> {
  return apiPost(`/attempts/${attemptId}/answers/batch`, accessToken, { answers });
}

export async function getAnswersForAttempt(
  accessToken: string,
  attemptId: string
): Promise<{ questionId: string; answerText: string | null; answerData: unknown; version: number }[]> {
  return apiGet(`/attempts/${attemptId}/answers`, accessToken);
}

export interface PostAuditLogPayload {
  eventType: string;
  eventData?: unknown;
  clientTimestamp?: string;
}

export async function postAuditLog(
  accessToken: string,
  attemptId: string,
  payload: PostAuditLogPayload
): Promise<AuditLog> {
  return apiPost<AuditLog>(`/attempts/${attemptId}/audit`, accessToken, payload);
}

// --- Dashboard API ---
export interface DashboardStats {
  activeExams: number;
  upcomingExams: number;
  integrityAlerts: number;
  totalExams: number;
}

export async function getDashboardStats(
  accessToken: string
): Promise<DashboardStats> {
  return apiGet<DashboardStats>("/dashboard/stats", accessToken);
}


// --- AI (Gemini) API ---
export interface GenerateQuestionsPayload {
  topic: string;
  subject?: string;
  count?: number;
  questionType?: "multiple_choice" | "true_false" | "short_answer" | "essay" | "code";
  difficultyLevel?: number;
}

export interface GeneratedQuestion {
  questionText: string;
  questionType: string;
  options?: string[];
  correctAnswer?: string | number;
  difficultyLevel?: number;
  points?: number;
}

export interface GenerateQuestionsResponse {
  questions: GeneratedQuestion[];
}

export async function generateQuestions(
  accessToken: string,
  payload: GenerateQuestionsPayload
): Promise<GenerateQuestionsResponse> {
  return apiPost<GenerateQuestionsResponse>("/ai/generate-questions", accessToken, payload);
}

export interface ChatPayload {
  prompt: string;
}

export interface ChatResponse {
  response: string;
}

export async function aiChat(accessToken: string, payload: ChatPayload): Promise<ChatResponse> {
  return apiPost<ChatResponse>("/ai/chat", accessToken, payload);
}

export interface GenerateSummaryPayload {
  attemptId: string;
  auditLogs: AuditLog[];
}

export interface GenerateSummaryResponse {
  summary: string;
}

export async function generateAuditSummary(
  accessToken: string,
  payload: GenerateSummaryPayload
): Promise<GenerateSummaryResponse> {
  // Use chat endpoint with a formatted prompt
  const prompt = `Analyze the following audit logs for a student exam attempt and provide a concise summary in Markdown format. Include both server-synced and offline-recorded events.

Attempt ID: ${payload.attemptId}
Total Events: ${payload.auditLogs.length}

Events:
${payload.auditLogs.map((log, i) =>
  `${i + 1}. [${new Date(log.serverTimestamp).toLocaleString()}] ${log.eventType}: ${JSON.stringify(log.eventData)}`
).join("\n")}

Provide your response in Markdown with clear headers (##) and bullet points. Include:
1. Overall exam activity timeline
2. Any integrity violations or suspicious behavior
3. Connection stability (offline/online events)
4. Key actions taken by the student
5. Recommendations if any concerns are identified`;

  const chatResponse = await aiChat(accessToken, { prompt });
  return { summary: chatResponse.response };
}

// --- Mock Test API (student only) ---
export interface CreateMockTestPayload {
  subject: string;
  materials?: string;
  questionCount?: number;
}

export interface MockTestExam {
  id: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  startTime: string;
  endTime: string;
  questionCount: number;
}

export interface MockTestListItem {
  id: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  startTime: string;
  endTime: string;
  questionCount: number;
  createdAt: string;
  latestAttempt: {
    id: string;
    score: number | null;
    maxScore: number | null;
    percentage: number | null;
    submittedAt: string | null;
  } | null;
}

export async function createMockTest(
  accessToken: string,
  payload: CreateMockTestPayload
): Promise<{ exam: MockTestExam }> {
  return apiPost<{ exam: MockTestExam }>("/mock-test/generate", accessToken, payload);
}

export async function listMyMockTests(accessToken: string): Promise<MockTestListItem[]> {
  const list = await apiGet<MockTestListItem[]>("/mock-test/list", accessToken);
  return Array.isArray(list) ? list : [];
}

export { API_BASE, AUTH_PREFIX };

