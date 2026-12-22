import mqtt from "mqtt";

/** The slice of an MQTT client the device needs; tests supply a fake. */
export interface MqttConnection {
  publish(topic: string, payload: string, retain: boolean): void;
  subscribe(topic: string): void;
  onConnect(listener: () => void): void;
  onMessage(listener: (topic: string, payload: string) => void): void;
  end(): Promise<void>;
}

export interface MqttConnectionOptions {
  url: string;
  clientId: string;
  username?: string;
  password?: string;
  /** Published by the broker if the connection drops (Home Assistant's availability). */
  will: { topic: string; payload: string };
}

/** How long a connected client may spend delivering its last messages before it is cut off. */
const END_GRACE_MS = 2_000;

/** Connects lazily and reconnects forever; publishes are queued while offline. */
export function connectMqtt(options: MqttConnectionOptions): MqttConnection {
  const client = mqtt.connect(options.url, {
    clientId: options.clientId,
    username: options.username,
    password: options.password,
    reconnectPeriod: 5_000,
    will: {
      topic: options.will.topic,
      payload: Buffer.from(options.will.payload),
      qos: 1,
      retain: true,
    },
  });
  // Connection errors are retried by the client; keep them from crashing the process.
  client.on("error", () => undefined);
  return {
    publish: (topic, payload, retain) => {
      client.publish(topic, payload, { qos: 1, retain });
    },
    subscribe: (topic) => {
      client.subscribe(topic, { qos: 1 });
    },
    onConnect: (listener) => {
      client.on("connect", listener);
    },
    onMessage: (listener) => {
      client.on("message", (topic, payload) => listener(topic, payload.toString("utf8")));
    },
    end: async () => {
      // A graceful end waits for every queued message to be acknowledged, which
      // never happens while the broker is unreachable.
      if (!client.connected) {
        await client.endAsync(true);
        return;
      }
      let timer: NodeJS.Timeout | undefined;
      const deadline = new Promise<void>((resolve) => {
        timer = setTimeout(() => {
          // An ending client never reconnects, so closing its socket finishes it.
          client.stream.destroy();
          resolve();
        }, END_GRACE_MS);
      });
      try {
        await Promise.race([client.endAsync(), deadline]);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
