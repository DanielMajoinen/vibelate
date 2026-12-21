export interface HealthCheck {
  check(): Promise<void>;
}

/** Stays under the 3s Docker HEALTHCHECK timeout so a hung check reports 503, not a probe timeout. */
export const DEFAULT_READINESS_TIMEOUT_MS = 2_000;

export async function checkReadiness(
  checks: readonly HealthCheck[],
  timeoutMs: number = DEFAULT_READINESS_TIMEOUT_MS,
): Promise<boolean> {
  const all = Promise.all(checks.map((check) => check.check())).then(() => true);
  // A check that rejects after the timeout has already won must not become unhandled.
  all.catch(() => undefined);
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs);
  });
  try {
    return await Promise.race([all, timeout]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
