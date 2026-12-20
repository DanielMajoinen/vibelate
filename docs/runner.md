# Self-hosted runners

GitHub Actions jobs can run on a home server instead of GitHub's hosted
runners, so they use no Actions minutes. `.github/runner/compose.yaml` is a
Dockhand Git stack with three runners for this repository and a private Docker
engine for their jobs.

Everything is named after the app, so each runner shows which repository it
serves wherever you see it:

| Where                | Name                                                            |
| -------------------- | --------------------------------------------------------------- |
| Dockhand stack       | `app-template-runner`                                           |
| Containers           | `app-template-runner-1` to `-3`, `app-template-runner-docker`   |
| GitHub runner list   | `app-template-<host>-1` to `-3`, such as `app-template-vault-1` |
| GitHub runner labels | `self-hosted`, `app-template`, `home`                           |

## How it works

- Each runner registers itself with this repository once, keeps its own
  credentials in a numbered folder under `RUNNER_STATE_DIRECTORY` (`1`, `2`,
  `3`), and reuses them on every later start. It updates itself when GitHub
  publishes a new runner release.
- Runners belong to this repository only, so they never take another app's
  jobs, even on the same host. Keep the repository private while they serve
  it: only its collaborators can then start jobs on your server.
- Jobs get their own Docker engine (Docker-in-Docker), never the host's socket,
  so a job can't touch the host's containers. Integration tests
  (Testcontainers) and image builds run in it. The engine is privileged, which
  Docker-in-Docker needs; it holds only CI images and build layers.
- Three runners take one push's three CI jobs (`checks`, `integration`,
  `images`) at once. To add a runner, copy a `runner-N` block in the compose
  file with the next number; it makes its own folder on first start.
- Limits are ceilings, not reservations: each runner may use 2 CPUs and 3 GB,
  the engine 4 CPUs and 6 GB. On a shared or small host, lower them with the
  variables below.
- The linter is pinned to oxlint 1.94.0, the last release that runs on CPUs
  without AVX, such as Vault's Celeron.

## Configuration

Set these in the Dockhand stack environment (`.github/runner/.env.example`
lists them):

| Variable                                     | Value                                                                         |
| -------------------------------------------- | ----------------------------------------------------------------------------- |
| `RUNNER_HOST`                                | The machine's name, such as `vault` or `atlas`; it goes in each runner's name |
| `RUNNER_STATE_DIRECTORY`                     | A folder owned by UID 1001, such as `/mnt/system/stacks/app-template-runner`  |
| `RUNNER_TOKEN`                               | A one-hour registration token, first start only; remove it afterwards         |
| `TZ`                                         | Defaults to `Australia/Melbourne`                                             |
| `RUNNER_REPOSITORY`                          | Only if the repository isn't `DanielMajoinen/app-template`                    |
| `RUNNER_CPUS`, `RUNNER_MEMORY`               | Per runner; default `2` and `3g`                                              |
| `RUNNER_ENGINE_CPUS`, `RUNNER_ENGINE_MEMORY` | The shared engine; default `4` and `6g`                                       |

## Deployment

1. On the host, create the state folder for the runner's user (UID 1001). On
   Atlas, run it in the Ubuntu WSL shell and use a folder on its own Linux
   filesystem, such as `/home/daniel/app-template-runner`; a Windows drive under
   `/mnt/c` can't keep the ownership.

   ```sh
   sudo install -d -o 1001 -g 1001 -m 0700 /mnt/system/stacks/app-template-runner
   ```

2. Make a registration token. It lasts an hour, and one token registers all
   three runners:

   ```sh
   gh api -X POST repos/DanielMajoinen/app-template/actions/runners/registration-token --jq .token
   ```

   Or copy it from the repository's Settings > Actions > Runners > New
   self-hosted runner (the `./config.sh` line).

3. In Dockhand, register a Git stack on the host: this repository, branch
   `main`, Compose path `.github/runner/compose.yaml`, automatic sync and deploy
   every five minutes (`*/5 * * * *`). Set the variables above, with the token
   as `RUNNER_TOKEN`, and deploy within the hour.
4. Check that `app-template-<host>-1` to `-3` show as Idle under Settings >
   Actions > Runners, then delete `RUNNER_TOKEN` from the stack environment.
5. Set the repository variable `RUNS_ON` to `["self-hosted","app-template"]`
   (Settings > Secrets and variables > Actions > Variables, or
   `gh api -X POST repos/DanielMajoinen/app-template/actions/variables -f name=RUNS_ON -f value='["self-hosted","app-template"]'`).
   CI and Release now run on the home runners.

Once registered, a runner keeps working until it is removed in GitHub, so the
token is needed only for a new runner or a lost state folder.

When the host is off or asleep, jobs wait in the queue until it is back. Delete
`RUNS_ON` to send them to GitHub's runners instead.

## Don't edit runner containers in Dockhand

Set variables in the stack's environment and deploy the stack. Editing a
container in Dockhand rebuilds it from its current settings: it splits the
multi-line startup command into words and drops the state-folder mount, and the
runner restarts in a loop with `syntax error: unexpected end of file`. To
recover, set a fresh `RUNNER_TOKEN` in the stack environment and deploy.

## Moving from the shared github-runner stack

Runners from docker-stacks' `github-runner` stack keep their old names. To move
an app onto its own stack:

1. Deploy this stack as above, with a new token.
2. Once the new runners are Idle, stop the old stack's runners for this app in
   Dockhand and remove them under Settings > Actions > Runners.

`RUNS_ON` can stay `["self-hosted","home"]`, since the new runners carry the
`home` label too, or change to `["self-hosted","app-template"]`.

## Backup and recovery

Back up the state folder; it holds the runners' credentials. If one runner's
folder is lost, remove that runner in GitHub, then deploy with a new
`RUNNER_TOKEN` and it registers again. The engine's `docker-data` volume is a
cache: free space with
`docker exec app-template-runner-docker docker system prune -af` if it grows.

To stop using the runners, delete `RUNS_ON`, stop the stack and remove the
runners in GitHub.
