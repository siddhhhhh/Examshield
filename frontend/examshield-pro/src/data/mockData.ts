export type UserRole = "student" | "instructor" | "admin";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar: string;
  status: "active" | "inactive";
  /** From API: firstName/lastName when synced with backend */
  firstName?: string;
  lastName?: string;
  studentProfile?: { id: string; userId: string; studentId: string } | null;
}

export interface Exam {
  id: string;
  title: string;
  description: string;
  duration: number;
  totalQuestions: number;
  status: "upcoming" | "in-progress" | "completed" | "archived";
  date: string;
  instructorId: string;
  courseCode: string;
  /** API-backed exams: start/end for edit */
  startTime?: string;
  endTime?: string;
  isPublished?: boolean;
  settings?: Record<string, unknown>;
}

export interface RubricCriterion {
  criterion: string;
  description: string;
  maxPoints: number;
}

export interface Question {
  id: string;
  examId: string;
  type: "mcq" | "essay" | "true-false" | "others";
  text: string;
  options?: string[];
  correctAnswer?: number;
  difficulty: "easy" | "medium" | "hard";
  points: number;
  rubric?: RubricCriterion[];
}

export interface ExamAttempt {
  id: string;
  examId: string;
  studentId: string;
  score: number;
  totalScore: number;
  submittedAt: string;
  answers: Record<string, string | number>;
  blockchainHash?: string;
  txHash?: string;
  /** Grading workflow status */
  gradingStatus?: "auto-graded" | "pending-review" | "graded";
  /** Instructor-assigned scores for essay/text questions */
  manualScores?: Record<string, number>;
  /** ID of instructor who graded */
  gradedBy?: string;
  /** Timestamp of grading */
  gradedAt?: string;
}

export interface AuditEvent {
  id: string;
  attemptId: string;
  studentId: string;
  type:
    | "start" | "answer" | "resume" | "offline" | "online" | "submit" | "flag"
    | "tab-switch" | "copy-attempt" | "paste-attempt"
    | "camera-off" | "camera-on" | "proctoring-start" | "proctoring-denied"
    | "fullscreen-requested" | "fullscreen-entered" | "fullscreen-exit-attempt"
    | "fullscreen-warning-shown" | "exam-terminated-fullscreen";
  timestamp: string;
  details: string;
  hash: string;
}

export interface CourseMaterial {
  id: string;
  title: string;
  description: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  fileData?: string; // base64 data URL for frontend-only storage
  courseCode: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface IntegrityAlert {
  id: string;
  studentName: string;
  examTitle: string;
  message: string;
  severity: "info" | "warning" | "critical";
  timestamp: string;
}

export interface BlockchainRecord {
  id: string;
  studentName: string;
  examTitle: string;
  hash: string;
  txHash: string;
  timestamp: string;
}

// ── Users ──────────────────────────────────────────────
export const users: User[] = [
  { id: "student-1", name: "Alex Johnson", email: "alex@university.edu", role: "student", avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=80&h=80&fit=crop&crop=face", status: "active" },
  { id: "student-2", name: "Emma Williams", email: "emma@university.edu", role: "student", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&h=80&fit=crop&crop=face", status: "active" },
  { id: "student-3", name: "James Brown", email: "james@university.edu", role: "student", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&h=80&fit=crop&crop=face", status: "active" },
  { id: "student-4", name: "Sofia Martinez", email: "sofia@university.edu", role: "student", avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=80&h=80&fit=crop&crop=face", status: "active" },
  { id: "student-5", name: "Liam Davis", email: "liam@university.edu", role: "student", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=80&h=80&fit=crop&crop=face", status: "inactive" },
  { id: "instructor-1", name: "Dr. Sarah Chen", email: "sarah.chen@university.edu", role: "instructor", avatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=80&h=80&fit=crop&crop=face", status: "active" },
  { id: "instructor-2", name: "Prof. Michael Lee", email: "michael.lee@university.edu", role: "instructor", avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=80&h=80&fit=crop&crop=face", status: "active" },
  { id: "admin-1", name: "Admin User", email: "admin@university.edu", role: "admin", avatar: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=80&h=80&fit=crop&crop=face", status: "active" },
];

// ── Exams ──────────────────────────────────────────────
export const exams: Exam[] = [
  { id: "1", title: "Advanced Data Structures", description: "Binary trees, graphs, and hash tables", duration: 90, totalQuestions: 25, status: "in-progress", date: "2026-02-07T10:00:00Z", instructorId: "instructor-1", courseCode: "CS301" },
  { id: "2", title: "Machine Learning Fundamentals", description: "Supervised and unsupervised learning", duration: 120, totalQuestions: 30, status: "upcoming", date: "2026-02-14T14:00:00Z", instructorId: "instructor-1", courseCode: "CS405" },
  { id: "3", title: "Database Systems", description: "SQL, normalization, and transactions", duration: 60, totalQuestions: 20, status: "upcoming", date: "2026-02-18T09:00:00Z", instructorId: "instructor-2", courseCode: "CS302" },
  { id: "4", title: "Operating Systems", description: "Process scheduling, memory management", duration: 90, totalQuestions: 25, status: "completed", date: "2026-01-20T10:00:00Z", instructorId: "instructor-1", courseCode: "CS303" },
  { id: "5", title: "Computer Networks", description: "TCP/IP, routing, and security", duration: 75, totalQuestions: 20, status: "completed", date: "2026-01-15T14:00:00Z", instructorId: "instructor-2", courseCode: "CS304" },
  { id: "6", title: "Software Engineering", description: "Agile, design patterns, testing", duration: 90, totalQuestions: 30, status: "archived", date: "2025-12-10T10:00:00Z", instructorId: "instructor-1", courseCode: "CS401" },
];

// ── Questions (Exam 1) ────────────────────────────────
export const questions: Question[] = [
  { id: "q1", examId: "1", type: "mcq", text: "What is the time complexity of inserting an element into a balanced BST?", options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"], correctAnswer: 1, difficulty: "easy", points: 4 },
  { id: "q2", examId: "1", type: "mcq", text: "Which data structure uses LIFO (Last In, First Out) principle?", options: ["Queue", "Stack", "Heap", "Linked List"], correctAnswer: 1, difficulty: "easy", points: 4 },
  { id: "q3", examId: "1", type: "mcq", text: "What is the worst-case time complexity of QuickSort?", options: ["O(n)", "O(n log n)", "O(n²)", "O(2ⁿ)"], correctAnswer: 2, difficulty: "medium", points: 4 },
  { id: "q4", examId: "1", type: "mcq", text: "In a max-heap, the root node contains:", options: ["The minimum element", "The maximum element", "The median element", "A random element"], correctAnswer: 1, difficulty: "easy", points: 4 },
  { id: "q5", examId: "1", type: "essay", text: "Explain the difference between BFS and DFS traversal algorithms. Include their time complexities and use cases.", difficulty: "hard", points: 10 },
  { id: "q6", examId: "1", type: "mcq", text: "Which traversal of a BST gives elements in sorted order?", options: ["Pre-order", "In-order", "Post-order", "Level-order"], correctAnswer: 1, difficulty: "medium", points: 4 },
  { id: "q7", examId: "1", type: "mcq", text: "The amortized time complexity of inserting into a dynamic array is:", options: ["O(1)", "O(log n)", "O(n)", "O(n²)"], correctAnswer: 0, difficulty: "medium", points: 4 },
  { id: "q8", examId: "1", type: "true-false", text: "A hash table always guarantees O(1) lookup time regardless of the hash function quality.", options: ["True", "False"], correctAnswer: 1, difficulty: "easy", points: 4 },
  { id: "q9", examId: "1", type: "mcq", text: "Which of the following is NOT a self-balancing BST?", options: ["AVL Tree", "Red-Black Tree", "Binary Search Tree", "B-Tree"], correctAnswer: 2, difficulty: "medium", points: 4 },
  { id: "q10", examId: "1", type: "essay", text: "Describe Dijkstra's shortest path algorithm. What are its limitations and how can they be addressed?", difficulty: "hard", points: 10 },
];

// ── Exam Attempts ─────────────────────────────────────
export const examAttempts: ExamAttempt[] = [
  { id: "attempt-1", examId: "4", studentId: "student-1", score: 88, totalScore: 100, submittedAt: "2026-01-20T11:30:00Z", answers: { "q1": 1, "q2": 1, "q3": 2, "q4": 1, "q5": "BFS uses queue and explores level by level. DFS uses stack and explores depth first. BFS has O(V+E) time complexity and is ideal for shortest path in unweighted graphs. DFS also has O(V+E) and is used for topological sorting and cycle detection.", "q6": 1, "q7": 0, "q8": 1, "q9": 2, "q10": "Dijkstra's algorithm finds shortest path using greedy approach with priority queue. It maintains a distance array and relaxes edges. Limitation: cannot handle negative weights. Bellman-Ford addresses this." }, blockchainHash: "0x7f3a8b2c1d4e5f6a7b8c9d0e1f2a3b4c", txHash: "0xabc123def456789abc123def456789ab" },
  { id: "attempt-2", examId: "5", studentId: "student-1", score: 72, totalScore: 80, submittedAt: "2026-01-15T15:15:00Z", answers: { "q1": 0, "q2": 1, "q3": 1 }, blockchainHash: "0x9c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f", txHash: "0x789abc321def456789abc321def45678" },
  { id: "attempt-3", examId: "6", studentId: "student-1", score: 95, totalScore: 100, submittedAt: "2025-12-10T11:45:00Z", answers: { "q1": 1, "q2": 0 }, blockchainHash: "0x4e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b", txHash: "0xdef789abc123456def789abc12345678" },
  { id: "attempt-4", examId: "4", studentId: "student-2", score: 92, totalScore: 100, submittedAt: "2026-01-20T11:20:00Z", answers: { "q1": 1, "q2": 1, "q3": 2, "q4": 1, "q5": "BFS explores all neighbors before going deeper using a queue. Time complexity O(V+E). Used for shortest path, level-order traversal. DFS goes as deep as possible using recursion or stack. Same O(V+E) complexity. Used for topological sort, connected components.", "q6": 1, "q7": 0, "q8": 1, "q9": 2, "q10": "Dijkstra finds shortest paths from source to all vertices using a min-heap. Greedy approach: always pick closest unvisited vertex. Cannot handle negative edge weights — use Bellman-Ford for that." }, blockchainHash: "0x1a5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e", txHash: "0x456def789abc123456def789abc12345" },
  { id: "attempt-5", examId: "4", studentId: "student-3", score: 76, totalScore: 100, submittedAt: "2026-01-20T11:45:00Z", answers: { "q1": 1, "q2": 0, "q3": 2, "q4": 1, "q5": "Both are graph traversals with O(V+E) complexity. BFS uses queue, DFS uses stack.", "q6": 0, "q7": 2, "q8": 0, "q9": 2, "q10": "Dijkstra uses greedy approach for shortest path." }, blockchainHash: "0x2b6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f", txHash: "0x567def789abc123456def789abc12346" },
  { id: "attempt-6", examId: "5", studentId: "student-2", score: 68, totalScore: 80, submittedAt: "2026-01-15T15:30:00Z", answers: { "q1": 1, "q2": 0, "q3": 2 }, blockchainHash: "0x3c7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a", txHash: "0x678def789abc123456def789abc12347" },
  { id: "attempt-7", examId: "6", studentId: "student-3", score: 82, totalScore: 100, submittedAt: "2025-12-10T12:00:00Z", answers: { "q1": 1, "q2": 1 }, blockchainHash: "0x4d8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b", txHash: "0x789def789abc123456def789abc12348" },
  { id: "attempt-8", examId: "4", studentId: "student-4", score: 64, totalScore: 100, submittedAt: "2026-01-20T11:50:00Z", answers: { "q1": 0, "q2": 1, "q3": 1, "q4": 0, "q5": "BFS and DFS are both search algorithms.", "q6": 2, "q7": 1, "q8": 0, "q9": 1, "q10": "Dijkstra is a graph algorithm." }, blockchainHash: "0x5e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b", txHash: "0x890def789abc123456def789abc12349" },
  { id: "attempt-9", examId: "5", studentId: "student-4", score: 55, totalScore: 80, submittedAt: "2026-01-15T16:00:00Z", answers: { "q1": 1, "q2": 1, "q3": 0 }, blockchainHash: "0x6f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c", txHash: "0x901def789abc123456def789abc12350" },
  { id: "attempt-10", examId: "6", studentId: "student-2", score: 90, totalScore: 100, submittedAt: "2025-12-10T11:30:00Z", answers: { "q1": 1, "q2": 1 }, blockchainHash: "0x7a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d", txHash: "0x012def789abc123456def789abc12351" },
  { id: "attempt-11", examId: "5", studentId: "student-5", score: 60, totalScore: 80, submittedAt: "2026-01-15T15:45:00Z", answers: { "q1": 0, "q2": 1, "q3": 2 }, blockchainHash: "0x8b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e", txHash: "0x123def789abc123456def789abc12352" },
];

// ── Audit Events ──────────────────────────────────────
export const auditEvents: AuditEvent[] = [
  // Student 1 — Alex Johnson (Operating Systems exam)
  { id: "evt-1", attemptId: "attempt-1", studentId: "student-1", type: "start", timestamp: "2026-01-20T10:00:00Z", details: "Exam session started", hash: "0xf1a2b3c4d5e6f7a8..." },
  { id: "evt-2", attemptId: "attempt-1", studentId: "student-1", type: "answer", timestamp: "2026-01-20T10:05:23Z", details: "Answered question 1 (MCQ: option B)", hash: "0xa2b3c4d5e6f7a8b9..." },
  { id: "evt-3", attemptId: "attempt-1", studentId: "student-1", type: "offline", timestamp: "2026-01-20T10:15:00Z", details: "Connection lost — answers buffered locally", hash: "0xb3c4d5e6f7a8b9c0..." },
  { id: "evt-4", attemptId: "attempt-1", studentId: "student-1", type: "online", timestamp: "2026-01-20T10:17:30Z", details: "Connection restored — 3 answers synced", hash: "0xc4d5e6f7a8b9c0d1..." },
  { id: "evt-5", attemptId: "attempt-1", studentId: "student-1", type: "resume", timestamp: "2026-01-20T10:20:00Z", details: "Session resumed after browser crash", hash: "0xd5e6f7a8b9c0d1e2..." },
  { id: "evt-6", attemptId: "attempt-1", studentId: "student-1", type: "answer", timestamp: "2026-01-20T10:45:12Z", details: "Answered question 15 (Essay: 342 words)", hash: "0xe6f7a8b9c0d1e2f3..." },
  { id: "evt-7", attemptId: "attempt-1", studentId: "student-1", type: "flag", timestamp: "2026-01-20T10:50:00Z", details: "Tab switch detected — possible integrity violation", hash: "0xf7a8b9c0d1e2f3a4..." },
  { id: "evt-8", attemptId: "attempt-1", studentId: "student-1", type: "submit", timestamp: "2026-01-20T11:30:00Z", details: "Exam submitted — 25/25 questions answered", hash: "0xa8b9c0d1e2f3a4b5..." },

  // Student 2 — Emma Williams (Operating Systems exam)
  { id: "evt-9", attemptId: "attempt-4", studentId: "student-2", type: "start", timestamp: "2026-01-20T10:00:00Z", details: "Exam session started", hash: "0xb9c0d1e2f3a4b5c6..." },
  { id: "evt-10", attemptId: "attempt-4", studentId: "student-2", type: "answer", timestamp: "2026-01-20T10:08:15Z", details: "Answered question 1 (MCQ: option B)", hash: "0xc0d1e2f3a4b5c6d7..." },
  { id: "evt-11", attemptId: "attempt-4", studentId: "student-2", type: "answer", timestamp: "2026-01-20T10:22:40Z", details: "Answered question 5 (Essay: 256 words)", hash: "0xd0e1f2a3b4c5d6e7..." },
  { id: "evt-12", attemptId: "attempt-4", studentId: "student-2", type: "answer", timestamp: "2026-01-20T10:45:00Z", details: "Answered question 10 (Essay: 189 words)", hash: "0xe0f1a2b3c4d5e6f7..." },
  { id: "evt-13", attemptId: "attempt-4", studentId: "student-2", type: "submit", timestamp: "2026-01-20T11:20:00Z", details: "Exam submitted — 25/25 questions answered", hash: "0xd1e2f3a4b5c6d7e8..." },

  // Student 3 — James Brown (Operating Systems exam)
  { id: "evt-14", attemptId: "attempt-5", studentId: "student-3", type: "start", timestamp: "2026-01-20T10:00:00Z", details: "Exam session started", hash: "0xe2f3a4b5c6d7e8f9..." },
  { id: "evt-15", attemptId: "attempt-5", studentId: "student-3", type: "answer", timestamp: "2026-01-20T10:12:00Z", details: "Answered question 2 (MCQ: option A)", hash: "0xf2a3b4c5d6e7f8a9..." },
  { id: "evt-16", attemptId: "attempt-5", studentId: "student-3", type: "flag", timestamp: "2026-01-20T10:25:00Z", details: "Window focus lost — alt-tab detected", hash: "0xa3b4c5d6e7f8a9b0..." },
  { id: "evt-17", attemptId: "attempt-5", studentId: "student-3", type: "flag", timestamp: "2026-01-20T10:30:00Z", details: "Multiple tab switches detected — 3 switches in 2 minutes", hash: "0xf3a4b5c6d7e8f9a0..." },
  { id: "evt-18", attemptId: "attempt-5", studentId: "student-3", type: "offline", timestamp: "2026-01-20T10:40:00Z", details: "Connection dropped — answers buffered", hash: "0xb4c5d6e7f8a9b0c1..." },
  { id: "evt-19", attemptId: "attempt-5", studentId: "student-3", type: "online", timestamp: "2026-01-20T10:43:00Z", details: "Connection restored — 2 answers synced", hash: "0xc5d6e7f8a9b0c1d2..." },
  { id: "evt-20", attemptId: "attempt-5", studentId: "student-3", type: "submit", timestamp: "2026-01-20T11:45:00Z", details: "Exam submitted — 22/25 questions answered", hash: "0xa4b5c6d7e8f9a0b1..." },

  // Student 4 — Sofia Martinez (Operating Systems exam)
  { id: "evt-21", attemptId: "attempt-8", studentId: "student-4", type: "start", timestamp: "2026-01-20T10:00:00Z", details: "Exam session started", hash: "0xd5e6f7a8b9c0d1e2..." },
  { id: "evt-22", attemptId: "attempt-8", studentId: "student-4", type: "answer", timestamp: "2026-01-20T10:06:30Z", details: "Answered question 1 (MCQ: option A)", hash: "0xe5f6a7b8c9d0e1f2..." },
  { id: "evt-23", attemptId: "attempt-8", studentId: "student-4", type: "offline", timestamp: "2026-01-20T10:18:00Z", details: "Connection lost — network timeout", hash: "0xf5a6b7c8d9e0f1a2..." },
  { id: "evt-24", attemptId: "attempt-8", studentId: "student-4", type: "offline", timestamp: "2026-01-20T10:22:00Z", details: "Still offline — 4 answers buffered locally", hash: "0xa6b7c8d9e0f1a2b3..." },
  { id: "evt-25", attemptId: "attempt-8", studentId: "student-4", type: "online", timestamp: "2026-01-20T10:28:00Z", details: "Connection restored — all buffered answers synced", hash: "0xb6c7d8e9f0a1b2c3..." },
  { id: "evt-26", attemptId: "attempt-8", studentId: "student-4", type: "flag", timestamp: "2026-01-20T11:10:00Z", details: "Clipboard paste detected in essay question", hash: "0xc6d7e8f9a0b1c2d3..." },
  { id: "evt-27", attemptId: "attempt-8", studentId: "student-4", type: "answer", timestamp: "2026-01-20T11:30:00Z", details: "Answered question 10 (Essay: 98 words)", hash: "0xd6e7f8a9b0c1d2e3..." },
  { id: "evt-28", attemptId: "attempt-8", studentId: "student-4", type: "submit", timestamp: "2026-01-20T11:50:00Z", details: "Exam submitted — 20/25 questions answered", hash: "0xe6f7a8b9c0d1e2f3..." },

  // Student 5 — Liam Davis (Computer Networks exam)
  { id: "evt-29", attemptId: "attempt-11", studentId: "student-5", type: "start", timestamp: "2026-01-15T14:00:00Z", details: "Exam session started", hash: "0xf6a7b8c9d0e1f2a3..." },
  { id: "evt-30", attemptId: "attempt-11", studentId: "student-5", type: "answer", timestamp: "2026-01-15T14:10:00Z", details: "Answered question 1 (MCQ: option A)", hash: "0xa7b8c9d0e1f2a3b4..." },
  { id: "evt-31", attemptId: "attempt-11", studentId: "student-5", type: "answer", timestamp: "2026-01-15T14:25:00Z", details: "Answered question 3 (MCQ: option C)", hash: "0xb7c8d9e0f1a2b3c4..." },
  { id: "evt-32", attemptId: "attempt-11", studentId: "student-5", type: "resume", timestamp: "2026-01-15T14:40:00Z", details: "Session resumed after page refresh", hash: "0xc7d8e9f0a1b2c3d4..." },
  { id: "evt-33", attemptId: "attempt-11", studentId: "student-5", type: "flag", timestamp: "2026-01-15T15:00:00Z", details: "Screen recording software detected", hash: "0xd7e8f9a0b1c2d3e4..." },
  { id: "evt-34", attemptId: "attempt-11", studentId: "student-5", type: "submit", timestamp: "2026-01-15T15:45:00Z", details: "Exam submitted — 18/20 questions answered", hash: "0xe7f8a9b0c1d2e3f4..." },
];

// ── Course Materials ──────────────────────────────────
export const courseMaterials: CourseMaterial[] = [
  { id: "mat-1", title: "Data Structures Overview", description: "Introduction to trees, graphs, and hash tables", fileName: "DS_Overview.pdf", fileType: "application/pdf", fileSize: 2457600, courseCode: "CS301", uploadedBy: "instructor-1", uploadedAt: "2026-01-05T08:00:00Z" },
  { id: "mat-2", title: "ML Lecture Slides Week 1", description: "Supervised learning fundamentals", fileName: "ML_Week1.pptx", fileType: "application/vnd.openxmlformats-officedocument.presentationml.presentation", fileSize: 5242880, courseCode: "CS405", uploadedBy: "instructor-1", uploadedAt: "2026-01-08T10:00:00Z" },
  { id: "mat-3", title: "SQL Cheat Sheet", description: "Quick reference for SQL queries", fileName: "SQL_CheatSheet.pdf", fileType: "application/pdf", fileSize: 512000, courseCode: "CS302", uploadedBy: "instructor-2", uploadedAt: "2026-01-10T14:00:00Z" },
];

// ── Integrity Alerts ──────────────────────────────────
export const integrityAlerts: IntegrityAlert[] = [
  { id: "alert-1", studentName: "James Brown", examTitle: "Advanced Data Structures", message: "Multiple tab switches detected during exam", severity: "warning", timestamp: "2026-02-07T10:30:00Z" },
  { id: "alert-2", studentName: "Liam Davis", examTitle: "Machine Learning Fundamentals", message: "Exam resumed after unexpected disconnection", severity: "info", timestamp: "2026-02-07T10:45:00Z" },
  { id: "alert-3", studentName: "Sofia Martinez", examTitle: "Advanced Data Structures", message: "Unusually rapid answer submission pattern", severity: "critical", timestamp: "2026-02-07T11:00:00Z" },
];

// ── Blockchain Records ────────────────────────────────
export const blockchainRecords: BlockchainRecord[] = [
  { id: "bc-1", studentName: "Alex Johnson", examTitle: "Operating Systems", hash: "0x7f3a8b2c1d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a", txHash: "0xabc123def456789abc123def456789abc123def4", timestamp: "2026-01-20T11:30:00Z" },
  { id: "bc-2", studentName: "Emma Williams", examTitle: "Computer Networks", hash: "0x9c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d", txHash: "0x789abc321def456789abc321def456789abc321d", timestamp: "2026-01-15T15:15:00Z" },
  { id: "bc-3", studentName: "James Brown", examTitle: "Operating Systems", hash: "0x1a5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c", txHash: "0x456def789abc123456def789abc123456def789a", timestamp: "2026-01-20T11:20:00Z" },
  { id: "bc-4", studentName: "Sofia Martinez", examTitle: "Software Engineering", hash: "0x4e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f", txHash: "0xdef789abc123456def789abc123456def789abc1", timestamp: "2025-12-10T11:45:00Z" },
];

// ── Testimonials ──────────────────────────────────────
export const testimonials = [
  { quote: "ExamShield transformed how we conduct online exams. Zero downtime, complete trust.", author: "Dr. Sarah Chen", role: "Dean of Engineering, MIT", avatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=64&h=64&fit=crop&crop=face" },
  { quote: "The fault-tolerance features saved our semester exam when the campus network went down.", author: "Prof. Michael Lee", role: "Computer Science, Stanford", avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=64&h=64&fit=crop&crop=face" },
  { quote: "Finally, an exam platform that prioritizes both fairness and accessibility.", author: "Dr. Maria Garcia", role: "Education Technology, Oxford", avatar: "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=64&h=64&fit=crop&crop=face" },
];

// ── Motivational Quotes ───────────────────────────────
export const motivationalQuotes = [
  "The secret of getting ahead is getting started. — Mark Twain",
  "Education is the most powerful weapon. — Nelson Mandela",
  "Success is not final, failure is not fatal. — Winston Churchill",
  "The beautiful thing about learning is nobody can take it away from you. — B.B. King",
  "The expert in anything was once a beginner. — Helen Hayes",
];

// ── Student Monitoring Data ───────────────────────────
export interface StudentMonitor {
  id: string;
  name: string;
  avatar: string;
  progress: number;
  status: "active" | "offline" | "submitted";
  lastActivity: string;
  flagged: boolean;
  questionsAnswered: number;
  totalQuestions: number;
}

export const studentMonitorData: StudentMonitor[] = [
  { id: "student-1", name: "Alex Johnson", avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=40&h=40&fit=crop&crop=face", progress: 72, status: "active", lastActivity: "2 min ago", flagged: false, questionsAnswered: 18, totalQuestions: 25 },
  { id: "student-2", name: "Emma Williams", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=40&h=40&fit=crop&crop=face", progress: 100, status: "submitted", lastActivity: "5 min ago", flagged: false, questionsAnswered: 25, totalQuestions: 25 },
  { id: "student-3", name: "James Brown", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=40&h=40&fit=crop&crop=face", progress: 44, status: "active", lastActivity: "1 min ago", flagged: true, questionsAnswered: 11, totalQuestions: 25 },
  { id: "student-4", name: "Sofia Martinez", avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=40&h=40&fit=crop&crop=face", progress: 0, status: "offline", lastActivity: "8 min ago", flagged: false, questionsAnswered: 6, totalQuestions: 25 },
  { id: "student-5", name: "Liam Davis", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=40&h=40&fit=crop&crop=face", progress: 88, status: "active", lastActivity: "30 sec ago", flagged: false, questionsAnswered: 22, totalQuestions: 25 },
];
