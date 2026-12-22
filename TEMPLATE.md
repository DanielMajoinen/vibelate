# Using this template

A starting point for bespoke, self-hosted applications: an API with optional
data store, MCP server, Home Assistant integration, frontend and homelab
deployment. Every module is present in the template, so it builds and tests as
a whole; `pnpm template:init` removes the modules you don't want.

## Start a project

1. On GitHub, click **Use this template** → **Create a new repository** (private).
2. Clone it and run init from the repository root:

   ```sh
   corepack enable
   pnpm template:init
   ```

   Init asks for a kebab-case name and which modules to keep. To run it
   unattended:

   ```sh
   pnpm template:init --name pool-log --modules database,mcp,deploy --yes
   pnpm template:init --dry-run --name pool-log --modules none --yes   # preview
   ```

3. Review the diff, run `pnpm check`, commit and push.
4. If you kept `deploy`, follow [docs/deployment.md](docs/deployment.md) once to
   register the stack. If you kept `runner`, follow [docs/runner.md](docs/runner.md)
   to run CI on your own server.

## Modules

The API (NestJS, health, metrics, structured logs, optional tracing) is always
included. Everything else is opt-in:

| Module           | Default | Adds                                                                                                                                                                                         |
| ---------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `database`       | yes     | PostgreSQL 18 + Drizzle (`packages/database`), migrator image, Testcontainers integration tests. Without it the example feature uses in-memory storage.                                      |
| `mcp`            | yes     | Stateless streamable-HTTP MCP endpoint at `/mcp` with scoped bearer tokens (`packages/nestjs-mcp`), ready to put behind Aperture.                                                            |
| `public-mcp`     | no      | A second MCP listener serving only `/mcp` to credentials marked public, a `public-mcp` network and a Traefik route, so the Claude mobile and web apps can connect. Needs `mcp` and `deploy`. |
| `home-assistant` | no      | MQTT discovery publisher (`packages/home-assistant`), an HA package with an offline alert, a dashboard card and a dev Mosquitto broker.                                                      |
| `frontend`       | no      | Vite + React web app (`apps/web`) on the shared app shell and Saffron theme (`packages/ui`), served by Caddy, which proxies `/api`. Installs on a phone's home screen.                       |
| `deploy`         | yes     | Digest-pinned GHCR release workflow, a Dockhand Git stack (`deploy/compose.yaml`) with Docktail tailnet labels, and an agent skill for first-time setup.                                     |
| `runner`         | yes     | Self-hosted GitHub Actions runners for the repository (`.github/runner`), deployed as a Dockhand stack and named after the app. See `docs/runner.md`.                                        |

`scripts/template/modules.json` is the source of truth for what each module owns.

## What init does

- Deletes the directories and files each unselected module owns, plus this file
  and the template tooling.
- Removes unselected modules' dependencies from `package.json` files.
- Strips module blocks from every text file (see below).
- Renames `app-template`, `App Template` and `app_template` to your project's name.
- Runs `pnpm install` to refresh the lockfile, then `pnpm format`.
- Writes `.template.json` with the template repository, name and modules.

## Updating projects

Projects pull template changes with `pnpm template:update`
(`scripts/template-update`, which init keeps). It replays init with the
project's recorded answers on the template commit the project last took and on
the newest one, then three-way merges the difference into the project. The
first run finds the starting commit by matching the project's initial commit
to the template's history; pass `--from <commit>` if the project did not start
from an untouched copy. Because updates replay init, keep `init.mjs` able to
initialise any commit with the same answers, and avoid renaming or moving
module files without need: a project's edits to a moved file show up as
conflicts.

## Maintaining the template

Code that belongs to a module is fenced with marker comments in whatever
comment syntax the file uses:

```ts
// >>> module:database
import { DatabaseModule } from "@app/nestjs-database";
// <<< module:database
```

Keep the block when the module is selected (only the marker lines are removed);
drop it otherwise. For code needed only when a module is **absent**, write an
inverse block whose lines are commented out — init uncomments them when the
module is dropped, so the unpruned template still compiles:

```ts
// >>> !module:database
// { provide: ItemsRepository, useClass: InMemoryItemsRepository },
// <<< !module:database
```

`>>> template` blocks are always removed. Blocks may nest. JSON has no
comments, so `package.json` scripts use `"//>>> module:x": ""` keys, and
dependencies are listed in `modules.json` instead.

When adding to a module, add its new paths and dependencies to `modules.json`.
The **Template** workflow initialises the template with several module
selections and runs `pnpm check`, `pnpm build` and Compose validation on each,
and fails if any marker or template name is left behind. Run a selection locally
with:

```sh
rsync -a --exclude node_modules --exclude .git ./ /tmp/try/
node scripts/template/init.mjs --root /tmp/try --name demo-app --modules none --yes
(cd /tmp/try && pnpm check)
```
