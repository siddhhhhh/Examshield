import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { type UserRole, type User, users } from "@/data/mockData";

interface AuthState {
  user: User | null;
  role: UserRole;
  isAuthenticated: boolean;
}

const initialState: AuthState = {
  user: null,
  role: "student",
  isAuthenticated: false,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    login(
      state,
      action: PayloadAction<{ email: string; password: string; role: UserRole }>
    ) {
      const user = users.find((u) => u.role === action.payload.role);
      if (user) {
        state.user = user;
        state.role = action.payload.role;
        state.isAuthenticated = true;
      }
    },
    logout(state) {
      state.user = null;
      state.isAuthenticated = false;
    },
    setRole(state, action: PayloadAction<UserRole>) {
      state.role = action.payload;
      const user = users.find((u) => u.role === action.payload);
      state.user = user || null;
    },
  },
});

export const { login, logout, setRole } = authSlice.actions;
export default authSlice.reducer;
