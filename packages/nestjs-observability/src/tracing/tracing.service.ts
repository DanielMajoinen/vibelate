import { Injectable, type OnApplicationShutdown } from "@nestjs/common";

import { shutdownNestTracing } from "./initialize-tracing.js";

@Injectable()
export class TracingService implements OnApplicationShutdown {
  async onApplicationShutdown(): Promise<void> {
    await shutdownNestTracing();
  }
}
