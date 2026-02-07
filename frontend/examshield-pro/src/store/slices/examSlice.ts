import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { type Exam, type Question } from "@/data/mockData";

interface ExamState {
  currentExam: Exam | null;
  questions: Question[];
  currentQuestionIndex: number;
  answers: Record<string, string | number>;
  flaggedQuestions: string[];
  timeRemaining: number;
  examStatus: "idle" | "in-progress" | "submitted";
  saveStatus: "saved" | "saving" | "offline";
  direction: 1 | -1;
}

const initialState: ExamState = {
  currentExam: null,
  questions: [],
  currentQuestionIndex: 0,
  answers: {},
  flaggedQuestions: [],
  timeRemaining: 0,
  examStatus: "idle",
  saveStatus: "saved",
  direction: 1,
};

const examSlice = createSlice({
  name: "exam",
  initialState,
  reducers: {
    startExam(
      state,
      action: PayloadAction<{ exam: Exam; questions: Question[] }>
    ) {
      state.currentExam = action.payload.exam;
      state.questions = action.payload.questions;
      state.currentQuestionIndex = 0;
      state.answers = {};
      state.flaggedQuestions = [];
      state.timeRemaining = action.payload.exam.duration * 60;
      state.examStatus = "in-progress";
      state.saveStatus = "saved";
    },
    selectAnswer(
      state,
      action: PayloadAction<{ questionId: string; answer: string | number }>
    ) {
      state.answers[action.payload.questionId] = action.payload.answer;
      state.saveStatus = "saving";
    },
    setSaveStatus(
      state,
      action: PayloadAction<"saved" | "saving" | "offline">
    ) {
      state.saveStatus = action.payload;
    },
    toggleFlag(state, action: PayloadAction<string>) {
      const idx = state.flaggedQuestions.indexOf(action.payload);
      if (idx >= 0) {
        state.flaggedQuestions.splice(idx, 1);
      } else {
        state.flaggedQuestions.push(action.payload);
      }
    },
    goToQuestion(state, action: PayloadAction<number>) {
      state.direction = action.payload > state.currentQuestionIndex ? 1 : -1;
      state.currentQuestionIndex = action.payload;
    },
    nextQuestion(state) {
      if (state.currentQuestionIndex < state.questions.length - 1) {
        state.direction = 1;
        state.currentQuestionIndex += 1;
      }
    },
    prevQuestion(state) {
      if (state.currentQuestionIndex > 0) {
        state.direction = -1;
        state.currentQuestionIndex -= 1;
      }
    },
    tick(state) {
      if (state.timeRemaining > 0) {
        state.timeRemaining -= 1;
      }
    },
    /** Restore timer and question index from IndexedDB after crash/refresh */
    restoreState(
      state,
      action: PayloadAction<{ remainingTime: number; currentQuestionIndex: number }>
    ) {
      state.timeRemaining = action.payload.remainingTime;
      state.currentQuestionIndex = action.payload.currentQuestionIndex;
    },
    /** Manually set remaining time (for persistence restoration) */
    setTimeRemaining(state, action: PayloadAction<number>) {
      state.timeRemaining = action.payload;
    },
    submitExam(state) {
      state.examStatus = "submitted";
    },
    resetExam() {
      return initialState;
    },
  },
});

export const {
  startExam,
  selectAnswer,
  setSaveStatus,
  toggleFlag,
  goToQuestion,
  nextQuestion,
  prevQuestion,
  tick,
  restoreState,
  setTimeRemaining,
  submitExam,
  resetExam,
} = examSlice.actions;
export default examSlice.reducer;
