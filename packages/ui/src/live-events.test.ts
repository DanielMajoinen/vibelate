import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  type EventSourceFactory,
  type EventSourceLike,
  type EventSourceMessage,
  useLiveEvents,
} from "./live-events.js";

type Listener = (event: EventSourceMessage) => void;

class FakeEventSource implements EventSourceLike {
  readonly listeners = new Map<string, Set<Listener>>();
  closed = false;

  constructor(readonly url: string) {}

  addEventListener(type: string, listener: Listener) {
    const listeners = this.listeners.get(type) ?? new Set<Listener>();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: Listener) {
    this.listeners.get(type)?.delete(listener);
  }

  close() {
    this.closed = true;
  }

  emit(type: string, message: EventSourceMessage = {}) {
    for (const listener of this.listeners.get(type) ?? []) listener(message);
  }

  change(topic: string) {
    this.emit("change", { data: JSON.stringify({ topic, timestamp: "2026-12-16T00:00:00.000Z" }) });
  }

  listenerCount() {
    return [...this.listeners.values()].reduce((total, set) => total + set.size, 0);
  }
}

function fakeFactory() {
  const sources: FakeEventSource[] = [];
  const createEventSource: EventSourceFactory = (url) => {
    const source = new FakeEventSource(url);
    sources.push(source);
    return source;
  };
  const latest = () => {
    const source = sources.at(-1);
    if (source === undefined) throw new Error("No event source was opened");
    return source;
  };
  return { sources, createEventSource, latest };
}

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
}

beforeEach(() => {
  vi.useFakeTimers();
  setVisibility("visible");
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useLiveEvents", () => {
  it("connects to the events stream", () => {
    const { createEventSource, sources } = fakeFactory();

    renderHook(() => useLiveEvents(["list"], () => {}, { createEventSource }));

    expect(sources.map((source) => source.url)).toEqual(["/api/events"]);
  });

  it("calls back only for the topics it was given", () => {
    const { createEventSource, latest } = fakeFactory();
    const onEvent = vi.fn();
    renderHook(() => useLiveEvents(["list", "week"], onEvent, { createEventSource }));

    act(() => latest().change("recipes"));
    expect(onEvent).not.toHaveBeenCalled();

    act(() => latest().change("list"));
    act(() => vi.advanceTimersByTime(150));
    act(() => latest().change("week"));
    act(() => vi.advanceTimersByTime(150));
    expect(onEvent).toHaveBeenCalledTimes(2);
  });

  it("coalesces back-to-back events into one callback", () => {
    const { createEventSource, latest } = fakeFactory();
    const onEvent = vi.fn();
    renderHook(() => useLiveEvents(["list", "week"], onEvent, { createEventSource }));

    act(() => latest().change("list"));
    act(() => latest().change("week"));
    act(() => vi.advanceTimersByTime(149));
    expect(onEvent).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));

    expect(onEvent).toHaveBeenCalledTimes(1);
  });

  it("calls back separately for events spaced further apart than the delay", () => {
    const { createEventSource, latest } = fakeFactory();
    const onEvent = vi.fn();
    renderHook(() => useLiveEvents(["list"], onEvent, { createEventSource, debounceMs: 50 }));

    act(() => latest().change("list"));
    act(() => vi.advanceTimersByTime(50));
    act(() => latest().change("list"));
    act(() => vi.advanceTimersByTime(50));

    expect(onEvent).toHaveBeenCalledTimes(2);
  });

  it("ignores messages that are not change events", () => {
    const { createEventSource, latest } = fakeFactory();
    const onEvent = vi.fn();
    renderHook(() => useLiveEvents(["list"], onEvent, { createEventSource }));

    act(() => latest().emit("change", { data: "not json" }));
    act(() => latest().emit("change", { data: JSON.stringify({ topic: "pantry" }) }));
    act(() => latest().emit("change", {}));

    expect(onEvent).not.toHaveBeenCalled();
  });

  it("calls the latest callback without reconnecting", () => {
    const { createEventSource, latest, sources } = fakeFactory();
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(
      ({ onEvent }) => useLiveEvents(["list"], onEvent, { createEventSource }),
      { initialProps: { onEvent: first } },
    );

    rerender({ onEvent: second });
    act(() => latest().change("list"));
    act(() => vi.advanceTimersByTime(150));

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(sources).toHaveLength(1);
  });

  it("polls while the stream is down and stops once it is back", () => {
    const { createEventSource, latest } = fakeFactory();
    const onEvent = vi.fn();
    renderHook(() => useLiveEvents(["list"], onEvent, { createEventSource, pollIntervalMs: 1000 }));

    act(() => latest().emit("error"));
    act(() => vi.advanceTimersByTime(3000));
    expect(onEvent).toHaveBeenCalledTimes(3);

    // Coming back refreshes once for anything missed, then polling stops.
    act(() => latest().emit("open"));
    expect(onEvent).toHaveBeenCalledTimes(4);
    act(() => vi.advanceTimersByTime(5000));
    expect(onEvent).toHaveBeenCalledTimes(4);
  });

  it("polls every 5 seconds by default", () => {
    const { createEventSource, latest } = fakeFactory();
    const onEvent = vi.fn();
    renderHook(() => useLiveEvents(["list"], onEvent, { createEventSource }));

    act(() => latest().emit("error"));
    act(() => vi.advanceTimersByTime(4999));
    expect(onEvent).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onEvent).toHaveBeenCalledTimes(1);
  });

  it("does not poll while the page is hidden", () => {
    const { createEventSource, latest } = fakeFactory();
    const onEvent = vi.fn();
    renderHook(() => useLiveEvents(["list"], onEvent, { createEventSource, pollIntervalMs: 1000 }));
    act(() => latest().emit("error"));

    setVisibility("hidden");
    act(() => vi.advanceTimersByTime(3000));
    expect(onEvent).not.toHaveBeenCalled();

    setVisibility("visible");
    act(() => vi.advanceTimersByTime(1000));
    expect(onEvent).toHaveBeenCalledTimes(1);
  });

  it("does not refresh for the first open", () => {
    const { createEventSource, latest } = fakeFactory();
    const onEvent = vi.fn();
    renderHook(() => useLiveEvents(["list"], onEvent, { createEventSource }));

    act(() => latest().emit("open"));

    expect(onEvent).not.toHaveBeenCalled();
  });

  it("starts one poll however many errors arrive", () => {
    const { createEventSource, latest } = fakeFactory();
    const onEvent = vi.fn();
    renderHook(() => useLiveEvents(["list"], onEvent, { createEventSource, pollIntervalMs: 1000 }));

    act(() => latest().emit("error"));
    act(() => latest().emit("error"));
    act(() => vi.advanceTimersByTime(1000));

    expect(onEvent).toHaveBeenCalledTimes(1);
  });

  it("reconnects and refreshes at once when the page becomes visible", () => {
    const { createEventSource, sources, latest } = fakeFactory();
    const onEvent = vi.fn();
    renderHook(() => useLiveEvents(["list"], onEvent, { createEventSource, pollIntervalMs: 1000 }));
    const first = latest();
    act(() => first.emit("error"));

    setVisibility("hidden");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(sources).toHaveLength(1);
    expect(onEvent).not.toHaveBeenCalled();

    setVisibility("visible");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(first.closed).toBe(true);
    expect(sources).toHaveLength(2);
    expect(onEvent).toHaveBeenCalledTimes(1);

    // The old poll is gone, and the new stream delivers changes.
    act(() => vi.advanceTimersByTime(5000));
    expect(onEvent).toHaveBeenCalledTimes(1);
    act(() => latest().change("list"));
    act(() => vi.advanceTimersByTime(150));
    expect(onEvent).toHaveBeenCalledTimes(2);
  });

  it("does nothing while disabled", () => {
    const { createEventSource, sources } = fakeFactory();

    renderHook(() => useLiveEvents(["list"], () => {}, { createEventSource, enabled: false }));

    expect(sources).toHaveLength(0);
  });

  it("is a no-op without EventSource and without a factory", () => {
    const onEvent = vi.fn();

    renderHook(() => useLiveEvents(["list"], onEvent));
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
      vi.advanceTimersByTime(60_000);
    });

    expect(onEvent).not.toHaveBeenCalled();
  });

  it("cleans up on unmount", () => {
    const { createEventSource, latest, sources } = fakeFactory();
    const onEvent = vi.fn();
    const { unmount } = renderHook(() =>
      useLiveEvents(["list"], onEvent, { createEventSource, pollIntervalMs: 1000 }),
    );
    const source = latest();
    act(() => source.emit("error"));
    act(() => source.change("list"));

    unmount();

    expect(source.closed).toBe(true);
    expect(source.listenerCount()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(5000);
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(onEvent).not.toHaveBeenCalled();
    expect(sources).toHaveLength(1);
  });
});
