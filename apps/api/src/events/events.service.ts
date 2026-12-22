import { type BeforeApplicationShutdown, Injectable } from "@nestjs/common";
import { type Observable, Subject } from "rxjs";

export interface LiveChangeEvent {
  /** Which part of the app changed, such as "items". Screens refetch the topics they show. */
  topic: string;
  timestamp: string;
}

/** Tells connected browsers which part of the app changed so they can refetch. */
@Injectable()
export class EventsService implements BeforeApplicationShutdown {
  private readonly events = new Subject<LiveChangeEvent>();

  emit(topic: string): void {
    this.events.next({ topic, timestamp: new Date().toISOString() });
  }

  stream(): Observable<LiveChangeEvent> {
    return this.events.asObservable();
  }

  /**
   * Ends every stream, so connected phones are let go when the app stops. This
   * must happen before Nest closes the HTTP server, which waits for them.
   */
  beforeApplicationShutdown(): void {
    this.events.complete();
  }
}
