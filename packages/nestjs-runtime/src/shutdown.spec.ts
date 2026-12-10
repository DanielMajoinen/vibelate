import { afterEach, describe, expect, it, vi } from "vitest";

import { waitForNestShutdown } from "./shutdown.js";

const listeners = new Map<NodeJS.Signals, () => void>();

afterEach(() => {
  listeners.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function captureSignalListeners(): void {
  vi.spyOn(process, "once").mockImplementation((signal, listener) => {
    if (signal === "SIGINT" || signal === "SIGTERM") {
      // SAFETY: Signal listeners are invoked without arguments by this test harness.
      listeners.set(signal, listener as () => void);
    }
    return process;
  });
  vi.spyOn(process, "removeListener").mockReturnValue(process);
}

describe("waitForNestShutdown", () => {
  it("closes the application and exits successfully after a shutdown signal", async () => {
    captureSignalListeners();
    const close = vi.fn().mockResolvedValue(undefined);
    const exit = vi.fn();
    const shutdown = waitForNestShutdown({ close }, { exit });

    listeners.get("SIGTERM")?.();
    listeners.get("SIGINT")?.();
    await shutdown;

    expect(close).toHaveBeenCalledOnce();
    expect(exit).toHaveBeenCalledWith(0);
  });

  it("exits unsuccessfully when application shutdown exceeds the timeout", async () => {
    vi.useFakeTimers();
    captureSignalListeners();
    const close = vi.fn(() => new Promise<void>(() => undefined));
    const exit = vi.fn();
    const shutdown = waitForNestShutdown({ close }, { exit, timeoutMs: 100 });

    listeners.get("SIGINT")?.();
    await vi.advanceTimersByTimeAsync(100);
    await shutdown;

    expect(exit).toHaveBeenCalledWith(1);
  });

  it("reports shutdown failures and exits unsuccessfully", async () => {
    captureSignalListeners();
    const close = vi.fn().mockRejectedValue(new Error("close failed"));
    const exit = vi.fn();
    const writeError = vi.fn();
    const shutdown = waitForNestShutdown({ close }, { exit, writeError });

    listeners.get("SIGTERM")?.();
    await shutdown;

    expect(writeError).toHaveBeenCalledWith(expect.stringContaining("close failed"));
    expect(exit).toHaveBeenCalledWith(1);
  });
});
