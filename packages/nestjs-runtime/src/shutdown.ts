import type { INestApplicationContext } from "@nestjs/common";

const DEFAULT_SHUTDOWN_TIMEOUT_MS = 10_000;

type ExitProcess = (code: number) => void;
type WriteError = (message: string) => void;
type ShutdownSignal = "SIGINT" | "SIGTERM";

export interface NestShutdownOptions {
  timeoutMs?: number;
  exit?: ExitProcess;
  writeError?: WriteError;
}

async function closeWithin(
  application: Pick<INestApplicationContext, "close">,
  timeoutMs: number,
): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      application.close(),
      new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      }),
    ]);
    return result !== false;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function waitForNestShutdown(
  application: Pick<INestApplicationContext, "close">,
  options: NestShutdownOptions = {},
): Promise<void> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_SHUTDOWN_TIMEOUT_MS;
  const exit = options.exit ?? process.exit;
  const writeError = options.writeError ?? ((message: string) => process.stderr.write(message));

  let signalShutdown: (() => void) | undefined;
  const signaled = new Promise<void>((resolve) => {
    signalShutdown = resolve;
  });
  const shutdown = (): void => signalShutdown?.();
  const signals: readonly ShutdownSignal[] = ["SIGINT", "SIGTERM"];

  for (const signal of signals) process.once(signal, shutdown);

  try {
    await signaled;
    const completed = await closeWithin(application, timeoutMs);
    exit(completed ? 0 : 1);
  } catch (error) {
    writeError(
      `Shutdown failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
    );
    exit(1);
  } finally {
    for (const signal of signals) process.removeListener(signal, shutdown);
  }
}
