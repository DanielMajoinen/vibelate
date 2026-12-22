import { z } from "zod";

/** A failed request: the HTTP status (0 when the server could not be reached) and a readable message. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** The error body NestJS sends: `message` is a string, or a list of strings for validation errors. */
const errorBodySchema = z.object({
  message: z.union([z.string(), z.array(z.string())]),
  statusCode: z.number().optional(),
});

const unreachableMessage = "Could not reach the server";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type Query = Record<string, string | number | boolean | undefined>;

export interface Http {
  /** Sends a request and parses the JSON answer with `schema`; anything else is an ApiError. */
  request<Schema extends z.ZodType, Body = undefined>(
    schema: Schema,
    method: HttpMethod,
    path: string,
    body?: Body,
    query?: Query,
  ): Promise<z.output<Schema>>;
  /** Sends a request whose answer has no body worth reading, such as a DELETE. */
  requestVoid(method: HttpMethod, path: string): Promise<void>;
}

/**
 * The fetch wrapper an app's API client is built on. `fetchImpl` defaults to
 * the global `fetch`, looked up at call time; tests pass their own. Paths are
 * relative (`/api/...`), which the dev server and Caddy both route to the API.
 */
export function createHttp(
  fetchImpl: typeof fetch = (input, init) => globalThis.fetch(input, init),
): Http {
  async function send<Body>(
    method: HttpMethod,
    path: string,
    body?: Body,
    query?: Query,
  ): Promise<Response> {
    const url = withQuery(path, query);
    const init: RequestInit =
      body === undefined
        ? { method, headers: { Accept: "application/json" } }
        : {
            method,
            headers: { Accept: "application/json", "Content-Type": "application/json" },
            body: JSON.stringify(body),
          };
    let response: Response;
    try {
      response = await fetchImpl(url, init);
    } catch {
      throw new ApiError(0, unreachableMessage);
    }
    if (!response.ok) throw await toApiError(response);
    return response;
  }

  return {
    async request(schema, method, path, body, query) {
      const response = await send(method, path, body, query);
      const json = await response.json().catch(() => null);
      const parsed = schema.safeParse(json);
      if (!parsed.success) {
        throw new ApiError(response.status, "The server sent something unexpected");
      }
      return parsed.data;
    },
    async requestVoid(method, path) {
      await send(method, path);
    },
  };
}

/** Appends the query values that are set; unset ones are left out. */
function withQuery(path: string, query: Query | undefined): string {
  if (query === undefined) return path;
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined) params.set(name, String(value));
  }
  const text = params.toString();
  return text === "" ? path : `${path}?${text}`;
}

async function toApiError(response: Response): Promise<ApiError> {
  const json = await response.json().catch(() => null);
  const parsed = errorBodySchema.safeParse(json);
  if (!parsed.success) {
    return new ApiError(
      response.status,
      response.statusText || `Request failed (${response.status})`,
    );
  }
  const { message } = parsed.data;
  return new ApiError(response.status, Array.isArray(message) ? message.join("; ") : message);
}
