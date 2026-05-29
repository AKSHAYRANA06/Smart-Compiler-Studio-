import type { AstSession } from "./types";

const KEY = "scs-ast-session";

export function saveAstSession(session: Omit<AstSession, "savedAt">) {
  const payload: AstSession = { ...session, savedAt: Date.now() };
  sessionStorage.setItem(KEY, JSON.stringify(payload));
}

export function loadAstSession(): AstSession | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AstSession;
  } catch {
    return null;
  }
}

export function clearAstSession() {
  sessionStorage.removeItem(KEY);
}
