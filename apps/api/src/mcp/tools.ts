import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { McpCredential } from "@app/nestjs-mcp";
import { z } from "zod";

import type { Item } from "../items/items.repository.js";
import type { ItemsService } from "../items/items.service.js";

/**
 * Array elements and object keys allowed in one call's arguments, checked before
 * they are validated. Without a limit, one large request can use up the server's memory.
 */
const maxToolInputElements = 10_000;

/**
 * Registers only the tools the caller's scopes allow. Tool output is data for
 * the agent; keep descriptions precise about what each tool does and does not do.
 */
export function createMcpServer(items: ItemsService, caller: McpCredential): McpServer {
  const server = new McpServer(
    { name: "app-template", version: "0.1.0" },
    { maxToolInputElements },
  );

  if (caller.scopes.includes("read")) {
    server.registerTool(
      "list_items",
      {
        description: "List the most recently created items, newest first.",
        inputSchema: { limit: z.number().int().min(1).max(100).default(20) },
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ limit }) => json({ items: await items.list(limit) }),
    );
  }

  if (caller.scopes.includes("write")) {
    server.registerTool(
      "create_item",
      {
        description: "Create one item with the given name.",
        inputSchema: { name: z.string().trim().min(1).max(200) },
        annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      },
      async ({ name }) => json(await items.create(name)),
    );
  }

  return server;
}

type ToolResult = Item | { items: Item[] };

function json(value: ToolResult) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value) }] };
}
