import { EventEmitter } from "node:events";

import { ServiceUnavailableException } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  EventsController,
  type EventStreamRequest,
  type EventStreamResponse,
  maxConnections,
  pingIntervalMs,
} from "./events.controller.js";
import { EventsService, type LiveChangeEvent } from "./events.service.js";

class RecordingResponse extends EventEmitter implements EventStreamResponse {
  statusCode: number | undefined;
  readonly headers = new Map<string, string>();
  readonly chunks: string[] = [];
  flushed = false;
  writableEnded = false;
  destroyed = false;
  failWrites = false;

  status(code: number): this {
    this.statusCode = code;
    return this;
  }

  setHeader(name: string, value: string): this {
    this.headers.set(name, value);
    return this;
  }

  flushHeaders(): void {
    this.flushed = true;
  }

  write(chunk: string): boolean {
    if (this.failWrites) throw new Error("write after end");
    this.chunks.push(chunk);
    return true;
  }

  end(): void {
    this.writableEnded = true;
  }
}

class ClosableRequest extends EventEmitter implements EventStreamRequest {}

describe("EventsService", () => {
  it("streams each emitted topic with a timestamp", () => {
    const service = new EventsService();
    const received: LiveChangeEvent[] = [];
    const subscription = service.stream().subscribe((event) => received.push(event));

    service.emit("list");
    service.emit("week");
    subscription.unsubscribe();
    service.emit("recipes");

    expect(received.map((event) => event.topic)).toEqual(["list", "week"]);
    expect(Number.isNaN(Date.parse(received[0]?.timestamp ?? ""))).toBe(false);
  });
});

describe("EventsController", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens an event stream, writes change frames and pings, and stops on close", () => {
    const service = new EventsService();
    const controller = new EventsController(service);
    const req = new ClosableRequest();
    const res = new RecordingResponse();

    controller.stream(req, res);

    expect(res.statusCode).toBe(200);
    expect(Object.fromEntries(res.headers)).toEqual({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    expect(res.flushed).toBe(true);

    service.emit("list");
    const [frame] = res.chunks;
    expect(frame).toMatch(/^event: change\ndata: \{"topic":"list","timestamp":"[^"]+"\}\n\n$/);

    vi.advanceTimersByTime(pingIntervalMs);
    expect(res.chunks.at(-1)).toBe(": ping\n\n");

    req.emit("close");
    const written = res.chunks.length;
    service.emit("week");
    vi.advanceTimersByTime(pingIntervalMs * 2);
    expect(res.chunks).toHaveLength(written);
  });

  it("also stops when the response closes, and only cleans up once", () => {
    const service = new EventsService();
    const controller = new EventsController(service);
    const req = new ClosableRequest();
    const res = new RecordingResponse();
    controller.stream(req, res);

    res.emit("close");
    req.emit("close");
    const written = res.chunks.length;
    service.emit("list");
    vi.advanceTimersByTime(pingIntervalMs * 2);

    expect(res.chunks).toHaveLength(written);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops writing to a response that has ended", () => {
    const service = new EventsService();
    const controller = new EventsController(service);
    const res = new RecordingResponse();
    controller.stream(new ClosableRequest(), res);

    res.writableEnded = true;
    service.emit("list");
    vi.advanceTimersByTime(pingIntervalMs * 2);

    expect(res.chunks).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cleans up when a write fails", () => {
    const service = new EventsService();
    const controller = new EventsController(service);
    const res = new RecordingResponse();
    controller.stream(new ClosableRequest(), res);

    res.failWrites = true;
    expect(() => service.emit("list")).not.toThrow();

    expect(res.writableEnded).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ends every open stream and clears its timer on shutdown", () => {
    const service = new EventsService();
    const controller = new EventsController(service);
    const responses = [new RecordingResponse(), new RecordingResponse()];
    for (const res of responses) controller.stream(new ClosableRequest(), res);
    expect(vi.getTimerCount()).toBe(2);

    controller.beforeApplicationShutdown();

    expect(responses.map((res) => res.writableEnded)).toEqual([true, true]);
    expect(vi.getTimerCount()).toBe(0);
    service.emit("list");
    expect(responses.flatMap((res) => res.chunks)).toEqual([]);
  });

  it("ends streams when the events service shuts down", () => {
    const service = new EventsService();
    const controller = new EventsController(service);
    const res = new RecordingResponse();
    controller.stream(new ClosableRequest(), res);

    service.beforeApplicationShutdown();

    expect(res.writableEnded).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("turns away streams past the limit and accepts one again after a close", () => {
    const service = new EventsService();
    const controller = new EventsController(service);
    const requests = Array.from({ length: maxConnections }, () => new ClosableRequest());
    for (const req of requests) controller.stream(req, new RecordingResponse());

    const refused = new RecordingResponse();
    expect(() => controller.stream(new ClosableRequest(), refused)).toThrow(
      ServiceUnavailableException,
    );
    expect(refused.flushed).toBe(false);

    requests[0]?.emit("close");
    expect(() => controller.stream(new ClosableRequest(), new RecordingResponse())).not.toThrow();
  });
});
