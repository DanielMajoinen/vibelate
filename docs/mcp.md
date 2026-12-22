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

<!-- >>> module:public-mcp -->

- `public` (default `false`) allows the credential on the public listener. See
  [Exposing MCP to the Claude apps](#exposing-mcp-to-the-claude-apps).

<!-- <<< module:public-mcp -->

Browser requests with an `Origin` header are rejected unless the origin is in
`MCP_ALLOWED_ORIGINS` (comma-separated). Agents send no `Origin`.

## Adding a tool

1. Register it in `createMcpServer` inside the scope block it belongs to.
2. Give it a precise description: what it does, what it does not, and any
   caveats an agent must know.
3. Set annotations: `readOnlyHint: true` for reads; `destructiveHint` and
   `idempotentHint` for writes.
4. Validate input with zod, bound list sizes, and return JSON text. A call may
   hold at most `maxToolInputElements` (`apps/api/src/mcp/tools.ts`) array
   elements and object keys; raise it if a tool needs more.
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
<!-- >>> module:public-mcp -->

## Exposing MCP to the Claude apps

The Claude mobile, web and desktop apps call custom connectors from Anthropic's
cloud, so they cannot reach the tailnet. This module adds a second listener for
the public Traefik on Nexus. Expose only applications whose data you are happy
to have reachable from the internet behind a bearer token: never finances.

```text
Claude apps ──> Anthropic ──HTTPS──> Traefik (Nexus, :443)          tailnet
                 outbound IPs        Host + Path(`/mcp`) only        clients
                                     Anthropic IP allowlist             │
                                     rate limit                         ▼
                                        │ network public-mcp    api :3000 (everything)
                                        └──────────────────────> api :3001 (only /mcp)
```

Isolation, from the edge in:

1. **Traefik** routes exactly `Host(app-template.d.majoinen.com) && Path(/mcp)`,
   only from [Anthropic's outbound IPv4 ranges](https://platform.claude.com/docs/en/api/ip-addresses),
   rate-limited. Every other path is Traefik's 404.
2. **The `public-mcp` Docker network** is shared only by Traefik and each exposed
   application's `api` container. Databases and web containers never join it.
3. **The public listener** (`MCP_PUBLIC_PORT`, 3001 in production) serves `/mcp`
   and nothing else, and accepts only credentials with `"public": true`. A
   tailnet token gets 401 there. Health, metrics and the REST API exist only on
   port 3000.

Give the public credential only the scopes the Claude apps need; keep
destructive tools behind a tailnet-only scope.

### Set up

1. **Credential.** Add a credential with `"public": true` and a fresh token to
   `MCP_CREDENTIALS` in the Dockhand stack environment before deploying; with
   `MCP_PUBLIC_PORT` set, production refuses to start without one.
2. **Network.** The first time, create the network on Nexus
   (`docker network create public-mcp`) and add it to Traefik's networks in
   docker-stacks `stacks/web/compose.yaml`. That push recreates Traefik.
3. **Route.** Copy `deploy/traefik/public-mcp.yml` to docker-stacks as
   `stacks/web/traefik/conf.d/app-template.yml` and merge it, then write it to the live `conf.d` on Nexus. Traefik watches that directory;
   `conf.d` is not deployed from Git, so going public stays a deliberate step.
4. **Connector.** In claude.ai, _Settings → Connectors → Add custom connector_:
   URL `https://app-template.d.majoinen.com/mcp`, sign-in **API key**, sent as
   **Authorization: Bearer**, with the public token. Connectors belong to your
   Claude account; confirm it appears in the mobile app on first use.

Requests from your own network are outside the allowlist and get 403; test
through the connector, or locally against port 3001 with `MCP_PUBLIC_PORT=3001`.
<!-- <<< module:public-mcp -->
