import "reflect-metadata";

import { request as httpRequest } from "node:http";

import { Controller, Get, type INestApplication, Post } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { SameOriginGuard } from "./same-origin.guard.js";

@Controller("things")
class ThingsController {
  @Get()
  read(): string {
    return "read";
  }

  @Post()
  change(): string {
    return "changed";
  }
}

describe("SameOriginGuard", () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ThingsController],
      providers: [{ provide: APP_GUARD, useClass: SameOriginGuard }],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.listen(0, "127.0.0.1");
    url = `${await app.getUrl()}/things`;
  });

  afterAll(async () => {
    await app?.close();
  });

  /** Uses node:http because fetch sets Host and Sec-Fetch-* itself. */
  const send = (method: string, headers: Record<string, string>) =>
    new Promise<number | undefined>((resolve, reject) => {
      httpRequest(url, { method, headers: { host: "app.example.ts.net", ...headers } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      })
        .on("error", reject)
        .end();
    });

  const own = "https://app.example.ts.net";
  const other = "https://evil.example";

  it.each([
    ["the app itself", { "sec-fetch-site": "same-origin", origin: own }],
    ["the address bar", { "sec-fetch-site": "none" }],
    ["the app in a browser without Sec-Fetch-Site", { origin: own }],
    ["a script, which sends neither header", {}],
  ])("lets %s make changes", async (_name, headers) => {
    expect(await send("POST", headers)).toBe(201);
  });

  it.each([
    ["another website", { "sec-fetch-site": "cross-site", origin: other }],
    [
      "another tailnet service",
      { "sec-fetch-site": "same-site", origin: "https://nas.example.ts.net" },
    ],
    ["another website in a browser without Sec-Fetch-Site", { origin: other }],
    ["another port on the same host", { origin: `${own}:8443` }],
    ["a sandboxed frame", { origin: "null" }],
  ])("refuses changes from %s", async (_name, headers) => {
    expect(await send("POST", headers)).toBe(403);
  });

  it("leaves reads alone", async () => {
    expect(await send("GET", { "sec-fetch-site": "cross-site" })).toBe(200);
  });
});
