/**
 * localStorage access hardened for environments where storage is blocked
 * (private windows, embedded webviews): every read and write is wrapped, and
 * a miss degrades to "nothing stored" instead of an exception. All app state
 * therefore works correctly when storage is empty or unavailable.
 */

export function loadJson<T>(key: string): T | undefined {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? undefined : (JSON.parse(raw) as T);
  } catch {
    return undefined;
  }
}

export function saveJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable or full — state stays in memory for the session.
  }
}

export function loadString(key: string): string | undefined {
  try {
    return window.localStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

export function saveString(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable — the choice holds for this session only.
  }
}
