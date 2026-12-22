# App Template

<!-- >>> template -->

> **This is a template.** Click **Use this template**, clone the new repository,
> then run `pnpm template:init`. See [TEMPLATE.md](TEMPLATE.md)
> for the modules you can opt in to and what init does.

<!-- <<< template -->

A bespoke, self-hosted application.

<!-- Describe what this application is for and who uses it. -->

## Architecture

```text
clients ──> api (NestJS) ──> optional: PostgreSQL · MQTT → Home Assistant
              ▲      ▲
   web (Caddy)┘      └ /mcp ← Aperture (agents)
```

- `apps/api` — NestJS API: REST endpoints under `/api`, health at `/health/live` and `/health/ready`, Prometheus metrics at `/metrics`.

<!-- >>> module:mcp -->

- `/mcp` on the API — MCP server for agents, reached through Aperture. See [docs/mcp.md](docs/mcp.md).

<!-- >>> module:public-mcp -->

- A second, public-only MCP listener behind Traefik on Nexus, for the Claude mobile and web apps. See [docs/mcp.md](docs/mcp.md#exposing-mcp-to-the-claude-apps).

<!-- <<< module:public-mcp -->

<!-- <<< module:mcp -->
<!-- >>> module:frontend -->

- `apps/web` — Vite + React web app on the shared app shell and Saffron theme (`packages/ui`), served by Caddy, which proxies `/api` to the API. See [docs/ui.md](docs/ui.md).

<!-- <<< module:frontend -->
<!-- >>> module:database -->

- `packages/database` — Drizzle schema, SQL migrations and the migrator image.

<!-- <<< module:database -->
<!-- >>> module:home-assistant -->

- `packages/home-assistant` — MQTT discovery publisher; `integrations/home-assistant` holds the HA package and dashboard card. See [docs/home-assistant.md](docs/home-assistant.md).

<!-- <<< module:home-assistant -->

- `packages/nestjs-*` — reusable NestJS modules (health, observability, runtime).

<!-- >>> module:deploy -->

- `deploy/` — production Compose stack, deployed by Dockhand. See [docs/deployment.md](docs/deployment.md).

<!-- <<< module:deploy -->
<!-- >>> module:runner -->

- `.github/runner/` — self-hosted GitHub Actions runners for this repository, named after the app. See [docs/runner.md](docs/runner.md).

<!-- <<< module:runner -->

The `items` feature (`apps/api/src/items`) is a worked example that touches
every module. Replace it with your own domain.

## Getting started

Requirements: Node.js 24, pnpm 10 (`corepack enable`) and Docker.

```sh
pnpm install
```

<!-- >>> module:database -->

Start PostgreSQL and apply migrations:

```sh
docker compose up -d postgres
pnpm db:migrate
```

<!-- <<< module:database -->

Run the API on http://localhost:3000:

```sh
pnpm dev
```

<!-- >>> module:frontend -->

Run the web app on http://localhost:5173 (it proxies `/api` to the API):

```sh
pnpm dev:web
```

<!-- <<< module:frontend -->

Local development needs no `.env` file: outside `NODE_ENV=production` the API
supplies public development defaults. Production refuses to start without its
secrets.

To run the whole stack in containers: `pnpm stack:up` (and `pnpm stack:down`).

## Development checks

```sh
pnpm check   # format, lint, architecture, typecheck, unit tests
pnpm build
```

<!-- >>> module:database -->

`pnpm test:integration` runs the PostgreSQL tests through Testcontainers (needs Docker).

<!-- <<< module:database -->

CI runs the same checks on every pull request.
<!-- >>> module:database -->

## Database changes

Edit `packages/database/src/schema.ts`, run `pnpm db:generate`, review and
commit the generated SQL. Migrations run before the API starts, locally and in
production.
<!-- <<< module:database -->
<!-- >>> module:deploy -->

## Releases

Merging to `main` publishes images to GHCR and opens a `deploy: release …` pull
request that pins them by digest. Merging that pull request deploys. See
[docs/deployment.md](docs/deployment.md).
<!-- <<< module:deploy -->
<!-- >>> module:runner -->

## Where CI runs

CI and Release run on GitHub's hosted runners unless the repository variable
`RUNS_ON` is set. Set it to `["self-hosted","app-template"]` once this app's
runners are up; see [docs/runner.md](docs/runner.md).
<!-- <<< module:runner -->

## Template updates

This project was made from a template. `.template.json` records the template
commit it is up to date with and the modules it was set up with. To bring in
template fixes, start from a clean branch and run:

```sh
pnpm template:update            # or --dry-run to see what would change
```

It sets up the old and new template commits with the same modules and merges
the difference into this project, keeping your own edits. Where both changed
the same lines it leaves conflict markers to resolve. Files you removed, such
as the example feature, are left alone. List paths to skip under `"ignore"` in
`.template.json` (end a directory with `/`).
