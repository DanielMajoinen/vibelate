# Deployment

Production runs as a **Dockhand Git stack** that points at this repository's
`deploy/compose.yaml`, following the docker-stacks policy: Git records the
desired state, Dockhand syncs it every five minutes, and image upgrades are
reviewed Git changes.

```text
merge to main ──> Release workflow ──> GHCR images (sha-<commit>, digest)
                                   └─> PR "deploy: release <sha>" pinning digests
merge that PR ──> Dockhand sync (≤5 min) ──> migrate ──> api ──> web
```

Services are reachable only on the tailnet, through Docktail:

- `https://app-template-api.<tailnet>.ts.net`: the API, including `/mcp`.

<!-- >>> module:frontend -->

- `https://app-template.<tailnet>.ts.net`: the web app.

<!-- <<< module:frontend -->

Nothing publishes a host port.

There is no sign-in, so the API refuses changes sent by other websites. It
compares the browser's `Origin` with the `Host` header when `Sec-Fetch-Site` is
missing, so any proxy in front must pass `Host` through unchanged.
<!-- >>> module:mcp -->
<!-- >>> module:public-mcp -->

The one exception to tailnet-only is `/mcp` on the public listener, reached
through Traefik on Nexus over the shared `public-mcp` network. Deploy this stack
on Nexus. See [Exposing MCP to the Claude apps](mcp.md#exposing-mcp-to-the-claude-apps).
<!-- <<< module:public-mcp -->
<!-- <<< module:mcp -->

## One-time setup

The `homelab-deploy` agent skill (`.claude/skills/homelab-deploy`) walks an
agent through these steps with the Aperture tools and stops for the steps only
you can do.

1. **GitHub.** In the repository's _Settings → Actions → General_, enable _Allow
   GitHub Actions to create and approve pull requests_. Merge something to
   `main` (or run the Release workflow by hand) to publish the first images, then
   merge the `deploy: release …` pull request it opens.
2. **Registry access.** GHCR packages from a private repository are private. If
   the target host's Dockhand environment has no `ghcr.io` registry credential
   yet, add one with a token that has only `read:packages`.
3. **Tailscale Services.** In the Tailscale console, define each Service
   _before_ the first deploy: name `app-template-api` (and `app-template` for the web
   app, if present), endpoint `tcp:443`, tag `tag:container`. The tailnet policy
   auto-approves and grants `tag:container`.
4. **Dockhand Git stack.** Create a Git stack on the target host (Nexus or Vault):
   - repository: this repository, branch `main`, with a read-only Git credential;
   - compose path: `deploy/compose.yaml`;
   - automatic sync and deploy every five minutes;
   - environment: every variable in `deploy/.env.example`, with real values.
     Generate secrets (`openssl rand -base64 48`); they live only in Dockhand.
5. **Data directory.** Create `DATA_DIRECTORY` on the host before the first
   deploy, and include it in host backups. PostgreSQL stores its data under
   `DATA_DIRECTORY/postgres`.
6. **Verify.** From a tailnet client with normal TLS validation:

   ```sh
   curl -sS https://app-template-api.<tailnet>.ts.net/health/ready
   ```

   New Services can take a few minutes to get certificates; retry rather than
   using `-k`.

7. **Record it in docker-stacks.** Add a row to the deployment-status table in the
   docker-stacks README (stack, host, "Git (app-template), `main`", "Every five
   minutes") and the stack to `hosts/<host>/stacks.txt`.

<!-- >>> module:mcp -->

Then connect the MCP server to Aperture: see the [MCP guide](mcp.md).

<!-- <<< module:mcp -->
<!-- >>> module:home-assistant -->

Set `MQTT_URL` and install the Home Assistant package: see the
[Home Assistant guide](home-assistant.md).

<!-- <<< module:home-assistant -->

## Releasing

Every push to `main` that changes application code runs CI, builds the
`linux/amd64` images and opens a pull request that rewrites the `# pin:<target>`
image lines in `deploy/compose.yaml` to `ghcr.io/…@sha256:…`. Review and merge it
to deploy. Pull requests opened by the workflow do not trigger CI themselves;
their only change is the image pins, which were built from commits that passed CI.

Never edit the pinned lines by hand. Other changes to `deploy/compose.yaml` (labels,
limits, new variables) go through normal pull requests and deploy on merge. Add new
variables to the Dockhand environment _before_ merging a change that requires them:
Compose refuses to start when a required variable is missing.

## Rolling back

Revert the `deploy: release …` merge commit and merge the revert. Dockhand
redeploys the previous digests. Migrations are not rolled back, so keep every
migration compatible with the previous release: add columns and tables first,
and remove them in a later release.

## Hardening

Application containers run read-only as non-root, drop every capability,
forbid privilege escalation, and are bounded in memory and processes. Logs
rotate at three 10 MB files. Override limits in `deploy/compose.yaml` only from
measurements.
