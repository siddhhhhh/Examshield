import { configureStore, combineReducers } from "@reduxjs/toolkit";
import { persistStore, persistReducer } from "redux-persist";
import storage from "redux-persist/lib/storage";
import authReducer from "./slices/authSlice";
import examReducer from "./slices/examSlice";
import uiReducer from "./slices/uiSlice";
import dataReducer from "./slices/dataSlice";
import verificationReducer from "./slices/verificationSlice";

const authPersistConfig = {
  key: "examshield-auth",
  storage,
  whitelist: ["user", "role", "isAuthenticated", "accessToken"] as string[],
};

const dataPersistConfig = {
  key: "examshield-data",
  storage,
};

const verificationPersistConfig = {
  key: "examshield-verification",
  storage,
};

const rootReducer = combineReducers({
  auth: persistReducer(authPersistConfig, authReducer),
  exam: examReducer,
  ui: uiReducer,
  data: persistReducer(dataPersistConfig, dataReducer),
  verification: persistReducer(verificationPersistConfig, verificationReducer),
});

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [
          "persist/PERSIST",
          "persist/REHYDRATE",
          "persist/REGISTER",
        ],
      },
    }),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
