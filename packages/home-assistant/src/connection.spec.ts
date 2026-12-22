import { once } from "node:events";
import { createServer, type Server, type Socket } from "node:net";

import { afterEach, describe, expect, it } from "vitest";

import { connectMqtt } from "./connection.js";

const connectionAccepted = Buffer.from([0x20, 0x02, 0x00, 0x00]);

let server: Server | undefined;
const sockets = new Set<Socket>();

/** Listens on a free port, handing each connection's first packet to `onConnect`. */
async function listen(onConnect: (socket: Socket) => void): Promise<number> {
  const started = createServer((socket) => {
    sockets.add(socket);
    socket.on("error", () => undefined);
    socket.once("data", () => onConnect(socket));
  });
  server = started;
  started.listen(0, "127.0.0.1");
  await once(started, "listening");
  const address = started.address();
  if (address === null || !(address instanceof Object)) throw new Error("No TCP address");
  return address.port;
}

function connect(port: number) {
  return connectMqtt({
    url: `mqtt://127.0.0.1:${port}`,
    clientId: "test",
    will: { topic: "test/availability", payload: "offline" },
  });
}

afterEach(() => {
  for (const socket of sockets) socket.destroy();
  sockets.clear();
  server?.close();
  server = undefined;
});

describe("connectMqtt", () => {
  it("ends at once when the broker is unreachable, dropping queued messages", async () => {
    const port = await listen(() => undefined);
    server?.close();
    const connection = connect(port);
    connection.publish("test/count/state", "1", true);

    const started = Date.now();
    await connection.end();
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  it("stops waiting for a broker that never acknowledges", async () => {
    const port = await listen((socket) => socket.write(connectionAccepted));
    const connection = connect(port);
    await new Promise<void>((resolve) => connection.onConnect(resolve));
    connection.publish("test/count/state", "1", true);

    const started = Date.now();
    await connection.end();
    expect(Date.now() - started).toBeLessThan(4_000);
  });
});
