import { useEffect, useRef } from "react";
import { z } from "zod";

/** What the server sends on `/api/events` for each change: which part of the app changed. */
export const liveChangeEventSchema = z.object({
  topic: z.string(),
  timestamp: z.string(),
});
export type LiveChangeEvent = z.infer<typeof liveChangeEventSchema>;

/** What the hook reads from an event: change events carry JSON in `data`. */
export interface EventSourceMessage {
  data?: string;
}

/** The part of the browser's `EventSource` the hook uses, so tests can fake it. */
export interface EventSourceLike {
  addEventListener(type: string, listener: (event: EventSourceMessage) => void): void;
  removeEventListener(type: string, listener: (event: EventSourceMessage) => void): void;
  close(): void;
}

export type EventSourceFactory = (url: string) => EventSourceLike;

export interface LiveEventsOptions {
  /** Turn the connection off, for example while a screen is hidden. Defaults to true. */
  enabled?: boolean;
  /** How often to refetch while the connection is down. Defaults to 5000. */
  pollIntervalMs?: number;
  /**
   * How long to wait before refetching after a change event, so a burst of
   * events becomes one refetch. Defaults to 150.
   */
  debounceMs?: number;
  /** Where to open the stream; defaults to the browser's `EventSource`. */
  createEventSource?: EventSourceFactory;
}

export const eventsUrl = "/api/events";
export const defaultPollIntervalMs = 5000;
export const defaultDebounceMs = 150;

function browserEventSource(): EventSourceFactory | undefined {
  if (typeof EventSource === "undefined") return undefined;
  return (url) => new EventSource(url);
}

/**
 * Calls `onEvent` whenever the server says one of `topics` changed, so the
 * screen can refetch. If the stream drops it polls until the stream is back,
 * and when the page becomes visible again it reconnects and refreshes at once,
 * so a phone that slept catches up.
 */
export function useLiveEvents(
  topics: readonly string[],
  onEvent: () => void,
  options: LiveEventsOptions = {},
): void {
  const {
    enabled = true,
    pollIntervalMs = defaultPollIntervalMs,
    debounceMs = defaultDebounceMs,
    createEventSource,
  } = options;

  const onEventRef = useRef(onEvent);
  const topicsRef = useRef(topics);
  useEffect(() => {
    onEventRef.current = onEvent;
    topicsRef.current = topics;
  });

  useEffect(() => {
    if (!enabled) return;
    const factory = createEventSource ?? browserEventSource();
    if (factory === undefined) return;

    let source: EventSourceLike | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let hadError = false;

    const refresh = () => {
      onEventRef.current();
    };

    const cancelDebounce = () => {
      if (debounceTimer === null) return;
      clearTimeout(debounceTimer);
      debounceTimer = null;
    };

    // Events that arrive while a refetch is already pending share it.
    const scheduleRefresh = () => {
      debounceTimer ??= setTimeout(() => {
        debounceTimer = null;
        refresh();
      }, debounceMs);
    };

    const stopPolling = () => {
      if (pollTimer === null) return;
      clearInterval(pollTimer);
      pollTimer = null;
    };

    const startPolling = () => {
      pollTimer ??= setInterval(() => {
        // A hidden page catches up when it becomes visible again.
        if (document.visibilityState === "hidden") return;
        refresh();
      }, pollIntervalMs);
    };

    const handleChange = (message: EventSourceMessage) => {
      const event = parseChange(message.data);
      if (event !== null && topicsRef.current.includes(event.topic)) {
        scheduleRefresh();
      }
    };

    const handleOpen = () => {
      stopPolling();
      if (hadError) {
        // Changes may have been missed while the stream was down.
        hadError = false;
        refresh();
      }
    };

    const handleError = () => {
      hadError = true;
      startPolling();
    };

    const disconnect = () => {
      if (source === null) return;
      source.removeEventListener("change", handleChange);
      source.removeEventListener("open", handleOpen);
      source.removeEventListener("error", handleError);
      source.close();
      source = null;
    };

    const connect = () => {
      disconnect();
      const next = factory(eventsUrl);
      next.addEventListener("change", handleChange);
      next.addEventListener("open", handleOpen);
      next.addEventListener("error", handleError);
      source = next;
    };

    const handleVisibility = () => {
      if (document.visibilityState !== "visible") return;
      stopPolling();
      hadError = false;
      cancelDebounce();
      connect();
      refresh();
    };

    connect();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      stopPolling();
      cancelDebounce();
      disconnect();
    };
  }, [enabled, pollIntervalMs, debounceMs, createEventSource]);
}

/** The change event in an SSE message, or null when it is missing or malformed. */
function parseChange(data: string | undefined) {
  if (data === undefined) return null;
  let json;
  try {
    json = JSON.parse(data);
  } catch {
    return null;
  }
  const parsed = liveChangeEventSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}
