import {
  type BeforeApplicationShutdown,
  Controller,
  Get,
  Inject,
  Req,
  Res,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Subscription } from "rxjs";

import { EventsService } from "./events.service.js";

export const pingIntervalMs = 25_000;
/** Open streams allowed at once; each holds a connection and a timer. */
export const maxConnections = 50;

/** The parts of an Express request the stream uses. */
export interface EventStreamRequest {
  on(event: "close", listener: () => void): void;
}

/** The parts of an Express response the stream uses. */
export interface EventStreamResponse {
  status(code: number): void;
  setHeader(name: string, value: string): void;
  flushHeaders(): void;
  write(chunk: string): void;
  on(event: "close", listener: () => void): void;
  end(): void;
  writableEnded?: boolean;
  destroyed?: boolean;
}

@Controller("api/events")
export class EventsController implements BeforeApplicationShutdown {
  /** The way to close each open stream. */
  private readonly connections = new Set<() => void>();

  constructor(@Inject(EventsService) private readonly events: EventsService) {}

  /** Server-sent events: one `change` event per change, and a ping to keep proxies open. */
  @Get()
  stream(@Req() req: EventStreamRequest, @Res() res: EventStreamResponse): void {
    if (this.connections.size >= maxConnections) {
      throw new ServiceUnavailableException("Too many live connections. Try again shortly");
    }

    res.status(200);
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    let closed = false;
    const subscription = new Subscription();
    const send = (chunk: string): void => {
      if (res.writableEnded === true || res.destroyed === true) {
        close();
        return;
      }
      try {
        res.write(chunk);
      } catch {
        close();
      }
    };
    const ping = setInterval(() => {
      send(": ping\n\n");
    }, pingIntervalMs);
    // A stream alone must not keep the process from exiting.
    ping.unref();

    // Whichever of the request, the response, a failed write or a shutdown
    // gets here first closes the stream; the rest find it already closed.
    const close = (): void => {
      if (closed) return;
      closed = true;
      clearInterval(ping);
      subscription.unsubscribe();
      this.connections.delete(close);
      if (res.writableEnded !== true && res.destroyed !== true) {
        try {
          res.end();
        } catch {
          // The connection is already gone.
        }
      }
    };
    this.connections.add(close);
    req.on("close", close);
    res.on("close", close);

    subscription.add(
      this.events.stream().subscribe({
        next: (event) => {
          send(`event: change\ndata: ${JSON.stringify(event)}\n\n`);
        },
        complete: close,
      }),
    );
  }

  /** Runs before Nest closes the HTTP server, which waits for every open connection. */
  beforeApplicationShutdown(): void {
    // Each stream removes itself as it closes, which a Set iteration allows.
    for (const close of this.connections) close();
  }
}
