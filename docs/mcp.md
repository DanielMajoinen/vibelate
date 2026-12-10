# MCP server

The API serves a stateless streamable-HTTP MCP endpoint at `POST /mcp`
(`apps/api/src/mcp`). Each request is authenticated with a bearer token,
and only the tools the caller's scopes allow are registered for it.

## Credentials

`MCP_CREDENTIALS` is a JSON array:

```json
[{ "token": "<32+ random characters>", "subject": "aperture", "scopes": ["read", "write"] }]
```

- `subject` names the caller for logs and auditing.
- `scopes` are free-form strings; `apps/api/src/mcp/tools.ts` decides which tools
  each scope unlocks. The example uses `read` and `write`.
- Tokens must be unique. Production rejects missing credentials and any token
  containing `replace-me`. Generate one with `openssl rand -base64 48`.
- Locally, the token `replace-me-local-development-token` has both scopes.

Browser requests with an `Origin` header are rejected unless the origin is in
`MCP_ALLOWED_ORIGINS` (comma-separated). Agents send no `Origin`.

## Adding a tool

1. Register it in `createMcpServer` inside the scope block it belongs to.
2. Give it a precise description: what it does, what it does not, and any
   caveats an agent must know.
3. Set annotations: `readOnlyHint: true` for reads; `destructiveHint` and
   `idempotentHint` for writes.
4. Validate input with zod, bound list sizes, and return JSON text.
5. Extend `apps/api/test/app.spec.ts` if it changes the tool list.

## Local testing

```sh
pnpm dev
curl -s localhost:3000/mcp \
  -H 'authorization: Bearer replace-me-local-development-token' \
  -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

Or point the MCP Inspector (`npx @modelcontextprotocol/inspector`) at
`http://localhost:3000/mcp` with the same bearer token.

## Connecting agents through Aperture

Agents reach tailnet MCP servers through the Aperture gateway rather than
per-client registrations. Once the API is reachable on the tailnet as the
Docktail Service `app-template-api`:

1. Verify an authenticated `initialize` POST to
   `https://app-template-api.<tailnet>.ts.net/mcp` returns 200, and one without a
   token returns 401.
2. In Aperture, add an MCP connector (for example `app-template`) with that URL
   and a `bearer_token` auth block holding a production token, then grant
   `app-template/**` to the intended users. The token lives only in Aperture and
   the Dockhand stack environment.
3. Force a capability refresh for the connector and restart Claude Code. Tools
   appear as `mcp__aperture__app-template_<tool>`.
4. Allowlist only read-only tools in `.claude/settings.json`.

The docker-stacks runbook (`stacks/docktail/README.md` → "Expose an MCP server
through Aperture") is the canonical version of these steps.
