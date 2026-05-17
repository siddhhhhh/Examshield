// Socket.IO client singletons (one per namespace).
//
// The instructor namespace is opened by Monitor.tsx via useExamMonitor.
// The student namespace can be opened from the exam-taking flow for presence (optional).

import { io, Socket } from "socket.io-client";

const getBaseUrl = (): string => {
  if (import.meta.env.VITE_API_URL) {
    return (import.meta.env.VITE_API_URL as string).replace(/\/$/, "");
  }
  return "";
};

const BASE = getBaseUrl();

const sockets: Partial<Record<"instructor" | "student", Socket>> = {};

/**
 * Connect (or reuse) the socket for a namespace. Pass the JWT as `token` — the server's
 * handshake middleware verifies it the same way verifyJWT does for HTTP routes.
 *
 * Calling this with a different token closes the existing socket and opens a new one,
 * so logout/login transitions are clean.
 */
export function getSocket(ns: "instructor" | "student", token: string): Socket {
  const existing = sockets[ns];
  // socket.io-client stashes auth on the socket itself.
  const existingToken = (existing as unknown as { auth?: { token?: string } } | undefined)?.auth?.token;
  if (existing && existingToken === token) {
    if (!existing.connected) existing.connect();
    return existing;
  }
  if (existing) {
    try { existing.disconnect(); } catch { /* ignore */ }
  }

  const url = `${BASE}/${ns}`;
  const next = io(url, {
    transports: ["websocket", "polling"],
    auth: { token },
    withCredentials: true,
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
  });
  sockets[ns] = next;
  return next;
}

export function closeSocket(ns: "instructor" | "student"): void {
  const s = sockets[ns];
  if (s) {
    try { s.disconnect(); } catch { /* ignore */ }
    delete sockets[ns];
  }
}
