import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import {
  type Exam, type Question, type ExamAttempt, type AuditEvent,
  type IntegrityAlert, type BlockchainRecord, type CourseMaterial,
  exams as mockExams, questions as mockQuestions,
  examAttempts as mockAttempts, auditEvents as mockAuditEvents,
  integrityAlerts as mockAlerts, blockchainRecords as mockBlockchain,
  courseMaterials as mockMaterials,
} from "@/data/mockData";

interface DataState {
  exams: Exam[];
  questions: Question[];
  examAttempts: ExamAttempt[];
  auditEvents: AuditEvent[];
  integrityAlerts: IntegrityAlert[];
  blockchainRecords: BlockchainRecord[];
  courseMaterials: CourseMaterial[];
}

const initialState: DataState = {
  exams: mockExams,
  questions: mockQuestions,
  examAttempts: mockAttempts,
  auditEvents: mockAuditEvents,
  integrityAlerts: mockAlerts,
  blockchainRecords: mockBlockchain,
  courseMaterials: mockMaterials,
};

const dataSlice = createSlice({
  name: "data",
  initialState,
  reducers: {
    // ── Exams ──────────────────────────
    setExams(state, action: PayloadAction<Exam[]>) {
      state.exams = action.payload;
    },
    setExamAttempts(state, action: PayloadAction<ExamAttempt[]>) {
      state.examAttempts = action.payload;
    },
    addExam(state, action: PayloadAction<Exam>) {
      state.exams.push(action.payload);
    },
    updateExam(state, action: PayloadAction<Exam>) {
      const idx = state.exams.findIndex((e) => e.id === action.payload.id);
      if (idx >= 0) state.exams[idx] = action.payload;
    },
    deleteExam(state, action: PayloadAction<string>) {
      state.exams = state.exams.filter((e) => e.id !== action.payload);
      state.questions = state.questions.filter((q) => q.examId !== action.payload);
    },
    archiveExam(state, action: PayloadAction<string>) {
      const exam = state.exams.find((e) => e.id === action.payload);
      if (exam) exam.status = "archived";
    },
    duplicateExam(state, action: PayloadAction<string>) {
      const exam = state.exams.find((e) => e.id === action.payload);
      if (exam) {
        const newId = crypto.randomUUID();
        state.exams.push({
          ...exam,
          id: newId,
          title: `${exam.title} (Copy)`,
          status: "upcoming",
        });
        const examQuestions = state.questions.filter((q) => q.examId === exam.id);
        examQuestions.forEach((q) => {
          state.questions.push({
            ...q,
            id: crypto.randomUUID(),
            examId: newId,
          });
        });
      }
    },

    // ── Questions ──────────────────────
    addQuestion(state, action: PayloadAction<Question>) {
      state.questions.push(action.payload);
    },
    updateQuestion(state, action: PayloadAction<Question>) {
      const idx = state.questions.findIndex((q) => q.id === action.payload.id);
      if (idx >= 0) state.questions[idx] = action.payload;
    },
    deleteQuestion(state, action: PayloadAction<string>) {
      state.questions = state.questions.filter((q) => q.id !== action.payload);
    },
    duplicateQuestion(state, action: PayloadAction<string>) {
      const question = state.questions.find((q) => q.id === action.payload);
      if (question) {
        state.questions.push({
          ...question,
          id: crypto.randomUUID(),
          text: `${question.text} (Copy)`,
        });
      }
    },

    // ── Integrity Alerts ──────────────
    addIntegrityAlert(state, action: PayloadAction<IntegrityAlert>) {
      state.integrityAlerts.push(action.payload);
    },
    dismissAlert(state, action: PayloadAction<string>) {
      state.integrityAlerts = state.integrityAlerts.filter((a) => a.id !== action.payload);
    },

    // ── Exam Attempts ─────────────────
    addExamAttempt(state, action: PayloadAction<ExamAttempt>) {
      state.examAttempts.push(action.payload);
    },
    /** Update attempt with manual grading scores */
    updateAttemptGrading(state, action: PayloadAction<{
      attemptId: string;
      score: number;
      manualScores: Record<string, number>;
      gradingStatus: "auto-graded" | "pending-review" | "graded";
      gradedBy?: string;
      gradedAt?: string;
    }>) {
      const attempt = state.examAttempts.find((a) => a.id === action.payload.attemptId);
      if (attempt) {
        attempt.score = action.payload.score;
        attempt.manualScores = action.payload.manualScores;
        attempt.gradingStatus = action.payload.gradingStatus;
        attempt.gradedBy = action.payload.gradedBy;
        attempt.gradedAt = action.payload.gradedAt;
      }
    },

    // ── Audit Events ──────────────────
    addAuditEvent(state, action: PayloadAction<AuditEvent>) {
      state.auditEvents.push(action.payload);
    },

    // ── Course Materials ──────────────
    addCourseMaterial(state, action: PayloadAction<CourseMaterial>) {
      state.courseMaterials.push(action.payload);
    },
    updateCourseMaterial(state, action: PayloadAction<CourseMaterial>) {
      const idx = state.courseMaterials.findIndex((m) => m.id === action.payload.id);
      if (idx >= 0) state.courseMaterials[idx] = action.payload;
    },
    deleteCourseMaterial(state, action: PayloadAction<string>) {
      state.courseMaterials = state.courseMaterials.filter((m) => m.id !== action.payload);
    },
  },
});

export const {
  setExams,
  setExamAttempts,
  addExam, updateExam, deleteExam, archiveExam, duplicateExam,
  addQuestion, updateQuestion, deleteQuestion, duplicateQuestion,
  addIntegrityAlert, dismissAlert, addExamAttempt, updateAttemptGrading, addAuditEvent,
  addCourseMaterial, updateCourseMaterial, deleteCourseMaterial,
} = dataSlice.actions;
export default dataSlice.reducer;
