import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import type { User, UserRole } from "@/data/mockData";
import type { ApiUser } from "@/lib/api";
import * as authApi from "@/lib/api";

const DEFAULT_AVATAR = "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=80&h=80&fit=crop&crop=face";

/** Map API user to frontend User (name, avatar, status) */
function apiUserToUser(api: ApiUser): User {
  const name = [api.firstName, api.lastName].filter(Boolean).join(" ") || api.email;
  return {
    id: api.id,
    name,
    email: api.email,
    role: api.role as UserRole,
    avatar: DEFAULT_AVATAR,
    status: "active",
    firstName: api.firstName,
    lastName: api.lastName,
    studentProfile: api.studentProfile ?? undefined,
  };
}

interface AuthState {
  user: User | null;
  role: UserRole;
  isAuthenticated: boolean;
  accessToken: string | null;
  isLoading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  role: "student",
  isAuthenticated: false,
  accessToken: null,
  isLoading: false,
  error: null,
};

export const loginThunk = createAsyncThunk<
  { user: User; accessToken: string; refreshToken: string },
  { email: string; password: string; role: UserRole },
  { rejectValue: string }
>("auth/login", async (payload, { rejectWithValue }) => {
  try {
    const res = await authApi.login({
      email: payload.email,
      password: payload.password,
      role: payload.role,
    });
    const data = res.data ?? res;
    const user = apiUserToUser(data.user);
    return {
      user,
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    };
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : "Login failed");
  }
});

export const registerThunk = createAsyncThunk<
  { user: User; accessToken: string; refreshToken: string },
  {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    role: UserRole;
    studentId?: string;
  },
  { rejectValue: string }
>("auth/register", async (payload, { rejectWithValue }) => {
  try {
    const res = await authApi.register(payload);
    const data = res.data ?? res;
    const user = apiUserToUser(data.user);
    return {
      user,
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    };
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : "Registration failed");
  }
});

export const logoutThunk = createAsyncThunk<void, void, { rejectValue: string }>(
  "auth/logout",
  async (_, { getState, rejectWithValue }) => {
    const state = getState() as { auth: AuthState };
    const token = state.auth.accessToken;
    try {
      if (token) await authApi.logout(token);
    } catch {
      // ignore logout API errors; clear local state anyway
    }
    return;
  }
);

export const getCurrentUserThunk = createAsyncThunk<
  User,
  void,
  { rejectValue: string }
>("auth/getCurrentUser", async (_, { getState, rejectWithValue }) => {
  const state = getState() as { auth: AuthState };
  const token = state.auth.accessToken;
  if (!token) return rejectWithValue("No token");
  try {
    const res = await authApi.getCurrentUser(token);
    const apiUser = res.data ?? res;
    return apiUserToUser(apiUser);
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : "Failed to fetch user");
  }
});

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    login(
      state,
      action: PayloadAction<{ email: string; password: string; role: UserRole }>
    ) {
      // Legacy sync login for demo fallback – no API call
      const { role } = action.payload;
      state.role = role;
      state.isAuthenticated = true;
      state.user = {
        id: `demo-${role}`,
        name: `Demo ${role}`,
        email: action.payload.email,
        role,
        avatar: DEFAULT_AVATAR,
        status: "active",
      };
    },
    logout(state) {
      state.user = null;
      state.accessToken = null;
      state.isAuthenticated = false;
      state.error = null;
    },
    setRole(state, action: PayloadAction<UserRole>) {
      state.role = action.payload;
      if (state.user) state.user.role = action.payload;
    },
    setCredentials(
      state,
      action: PayloadAction<{ user: User; accessToken: string }>
    ) {
      state.user = action.payload.user;
      state.role = action.payload.user.role as UserRole;
      state.accessToken = action.payload.accessToken;
      state.isAuthenticated = true;
      state.error = null;
    },
    clearError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // login
      .addCase(loginThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(loginThunk.fulfilled, (state, action) => {
        state.isLoading = false;
        state.error = null;
        state.user = action.payload.user;
        state.role = action.payload.user.role as UserRole;
        state.accessToken = action.payload.accessToken;
        state.isAuthenticated = true;
      })
      .addCase(loginThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload ?? "Login failed";
      })
      // register
      .addCase(registerThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(registerThunk.fulfilled, (state, action) => {
        state.isLoading = false;
        state.error = null;
        state.user = action.payload.user;
        state.role = action.payload.user.role as UserRole;
        state.accessToken = action.payload.accessToken;
        state.isAuthenticated = true;
      })
      .addCase(registerThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload ?? "Registration failed";
      })
      // logout
      .addCase(logoutThunk.fulfilled, (state) => {
        state.user = null;
        state.accessToken = null;
        state.isAuthenticated = false;
        state.error = null;
      })
      // getCurrentUser
      .addCase(getCurrentUserThunk.fulfilled, (state, action) => {
        state.user = action.payload;
        state.role = action.payload.role as UserRole;
      });
  },
});

export const { login, logout, setRole, setCredentials, clearError } =
  authSlice.actions;
export default authSlice.reducer;
