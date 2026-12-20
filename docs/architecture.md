# Architecture and module boundaries

The workspace separates reusable capabilities from runtime composition:

```text
apps/*  (composition roots)
  │
  ├──> packages/nestjs-*   NestJS modules: lifecycle, DI, controllers
  │        │
  │        v
  └──> packages/*          framework-neutral capabilities
```

Each workspace declares its role in `package.json` under `x-architecture`
(`application`, `nestjs-adapter` or `framework-neutral`). `pnpm architecture:check`
enforces these rules:

- applications may depend on any package, but never on another application;
- packages never depend on applications;
- framework-neutral packages never depend on NestJS or a `nestjs-*` adapter;
- an adapter that wraps a neutral package declares it in `x-architecture.wraps`;
- no dependency cycles, no imports through another workspace's `src/` or
  `dist/`, and every imported workspace package is declared in the manifest.

## Placing new code

1. Start in the application. Extract to a package only when the code has an
   independent consumer or is a framework-neutral capability.
2. Put framework-neutral logic and contracts in `packages/<name>`.
3. Put NestJS lifecycle and dependency injection in `packages/nestjs-<name>`,
   wrapping the neutral package rather than reimplementing it.
4. Compose both in the application.

## Packages

- `observability` (neutral) — Structured JSON logger and Prometheus registry
- `nestjs-observability` (adapter) — Nest logger, `/metrics`, OpenTelemetry tracing
- `nestjs-health` (adapter) — `/health/live` and `/health/ready` with pluggable checks
- `nestjs-runtime` (adapter) — Bounded graceful shutdown on SIGINT/SIGTERM

<!-- >>> module:frontend -->

- `ui` (neutral) — React app shell, components, live-update hook and themes for `apps/web`; see [ui.md](ui.md)

<!-- <<< module:frontend -->
<!-- >>> module:database -->

- `database` (neutral) — Drizzle schema, client and migrator
- `nestjs-database` (adapter) — Global `DatabaseService` with shutdown

<!-- <<< module:database -->
<!-- >>> module:mcp -->

- `nestjs-mcp` (adapter) — Bearer-authenticated stateless MCP endpoint

<!-- <<< module:mcp -->
<!-- >>> module:home-assistant -->

- `home-assistant` (neutral) — MQTT discovery device and connection
- `nestjs-home-assistant` (adapter) — Bootstrap/shutdown lifecycle, no-op without `MQTT_URL`

<!-- <<< module:home-assistant -->
