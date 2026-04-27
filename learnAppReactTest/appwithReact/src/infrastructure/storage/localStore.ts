import type { AppState } from "../../domain/study/models";

const STORAGE_KEY = "learn-app::snapshot";

export function loadAppSnapshot(): AppState | null {
  try {
    const rawValue = window.localStorage.getItem(STORAGE_KEY);

    if (!rawValue) {
      return null;
    }

    return JSON.parse(rawValue) as AppState;
  } catch {
    return null;
  }
}

export function saveAppSnapshot(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore write failures in demo mode.
  }
}
