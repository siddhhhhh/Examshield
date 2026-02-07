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

const getAuthHeaders = (accessToken: string): HeadersInit => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${accessToken}`,
});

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

async function apiGet<T>(path: string, accessToken: string): Promise<T> {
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

export async function listExams(accessToken: string): Promise<ApiExam[]> {
  return apiGet<ApiExam[]>("/exams", accessToken);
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
/ --- Email schedules (instructor/admin): send to students enrolled in an exam ---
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
  exam?: { id: string; title: string };
}

export async function listExamAccommodations(accessToken: string, examId: string): Promise<AccommodationRequest[]> {
  return apiGet<AccommodationRequest[]>(`/exams/${examId}/accommodations`, accessToken);
}

export async function assignTimeExtension(
  accessToken: string,
  examId: string,
  payload: { studentId?: string; studentEmail?: string; timeExtensionMinutes: number; notes?: string }
): Promise<AccommodationRequest> {
  return apiPost<AccommodationRequest>(`/exams/${examId}/accommodations/assign`, accessToken, payload);
}

export { API_BASE, AUTH_PREFIX };

