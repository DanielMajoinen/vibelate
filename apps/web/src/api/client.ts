import { createHttp } from "@app/ui";
import { z } from "zod";

export const itemSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.string(),
});
export type Item = z.infer<typeof itemSchema>;

const itemListSchema = z.object({ items: z.array(itemSchema) });

/** Everything the screens ask of the server. Tests pass an in-memory one. */
export interface ApiClient {
  listItems(): Promise<Item[]>;
  createItem(name: string): Promise<Item>;
}

/** Builds the client on the shared fetch wrapper; `fetchImpl` defaults to the global `fetch`. */
export function createApiClient(fetchImpl?: typeof fetch): ApiClient {
  const http = createHttp(fetchImpl);
  return {
    listItems: async () => (await http.request(itemListSchema, "GET", "/api/items")).items,
    createItem: (name) => http.request(itemSchema, "POST", "/api/items", { name }),
  };
}

/** The client the app uses: the global `fetch` against the same origin. */
export const api: ApiClient = createApiClient();
