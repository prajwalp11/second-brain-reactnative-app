/**
 * Server error text (e.g. "Domain does not exist", stack-ish validation strings) is for logs, not people.
 * Log the full error for debugging and give the UI a plain message instead.
 */
export function logApiError(context: string, error: unknown): void {
  const e = error as { response?: { status?: number; data?: unknown }; message?: string };
  console.warn(`[${context}]`, e?.response?.status ?? '', e?.response?.data ?? e?.message ?? error);
}

/** HTTP status of an axios error, if any. */
export function errorStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } })?.response?.status;
}

/** Logs the error and returns the user-facing message: `fallback`, or a wait message when rate-limited. */
export function friendlyError(context: string, error: unknown, fallback: string): string {
  logApiError(context, error);
  if (errorStatus(error) === 429) return 'Too many attempts. Try again in a few minutes.';
  return fallback;
}
