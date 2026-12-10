export interface HealthCheck {
  check(): Promise<void>;
}

export async function checkReadiness(checks: readonly HealthCheck[]): Promise<boolean> {
  try {
    await Promise.all(checks.map((check) => check.check()));
    return true;
  } catch {
    return false;
  }
}
