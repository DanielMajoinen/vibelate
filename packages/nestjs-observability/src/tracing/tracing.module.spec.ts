import { describe, expect, it } from "vitest";

import { TracingService } from "./tracing.service.js";
import { TracingModule } from "./tracing.module.js";

describe("TracingModule", () => {
  it("configures the shutdown owner without being global", () => {
    const module = TracingModule.forRoot();

    expect(module.module).toBe(TracingModule);
    expect(module.providers).toContain(TracingService);
    expect(Reflect.getMetadata("global", TracingModule)).not.toBe(true);
  });
});
