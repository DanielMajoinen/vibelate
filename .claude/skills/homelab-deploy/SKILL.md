---
name: homelab-deploy
description: First-time deployment of this application to the homelab, plus later checks. It covers publishing images, registering the Dockhand Git stack, Docktail tailnet Services, the Aperture MCP connector and the docker-stacks bookkeeping. Use when asked to deploy, ship to the homelab, set up Dockhand, put the app on the tailnet, or connect its MCP server to Aperture.
---

# Homelab deploy

[docs/deployment.md](../../../docs/deployment.md) is the source of truth; follow
its order. This skill says what to automate and where to stop for the user.

## Gather first

- Target host: Nexus or Vault (see the docker-stacks README host inventory).
- Whether the first `deploy: release …` pull request has merged:
  `deploy/compose.yaml` must contain `@sha256:` pins, not `:unreleased`.
- The tailnet name, from an existing Service URL (`*.ts.net`).

## Do yourself

- Check GitHub state with `gh`: the Release workflow's latest run, the open
  deploy pull request, and that Actions may create pull requests.
- Check Dockhand with the `mcp__aperture__dockhand_*` tools: the target
  environment, whether a `ghcr.io` registry credential exists, and whether a Git
  credential can read this repository.
- Create the Git stack with `mcp__aperture__dockhand_create_git_stack`. Use branch
  `main`, compose path `deploy/compose.yaml`, five-minute auto-sync and deploy,
  and the variables from `deploy/.env.example` (values come from the user;
  see below). Ask before creating it.
- Create `DATA_DIRECTORY` on the host with `mcp__aperture__TailnetSSH_run_command`
  after the user approves the path.
- Verify `/health/ready` with `curl` from the Mac using normal TLS (never `-k`);
  retry for a few minutes while certificates are issued. For MCP, expect 200 for
  an authenticated `initialize` and 401 without a token.
- Open a docker-stacks pull request that adds the README deployment-table row and
  the `hosts/<host>/stacks.txt` entry, plus, with Home Assistant, the package copy
  under `stacks/home-assistant/config/tracked/packages/`.

## Hand to the user (no tool can do these)

Give exact values, then wait for confirmation:

1. Tailscale console: define a Service for each `docktail.service.name` label in
   `deploy/compose.yaml`, with endpoint **tcp:443** and tag **tag:container**,
   before the stack first deploys.
2. Secrets: the user enters `POSTGRES_PASSWORD`, `MCP_CREDENTIALS` and any broker
   credentials in the Dockhand stack environment, or approves generating them
   host-side. Never ask for, display or log secret values.
3. Aperture: the MCP connector (URL `https://<api service>.<tailnet>.ts.net/mcp`,
   `bearer_token` auth), a `<connector>/**` grant, a capability refresh and a
   Claude Code restart.

<!-- >>> module:public-mcp -->

4. Public MCP, only if the user confirms this application may be public (never
   finances): follow "Exposing MCP to the Claude apps" in `docs/mcp.md`. You may
   open the docker-stacks pull request (network and route) and, after it merges
   and the user approves, write the route to Nexus's live `conf.d`. The user adds
   the claude.ai connector with the public token.

<!-- <<< module:public-mcp -->

## Troubleshooting

- Pull fails with `unauthorized`: the host has no `ghcr.io` credential, or the
  token lacks `read:packages`.
- Compose fails with `Set … in the Dockhand stack environment`: a required
  variable is missing from the stack environment.
- `migrate` exits non-zero: read its logs in Dockhand. It reports only error
  codes, so check PostgreSQL logs for details.
- A Service resolves but times out: the console endpoint isn't `tcp:443`, or the
  certificate is still being issued. See the docker-stacks
  `tailnet-service` skill for the rest.
