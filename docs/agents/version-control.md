# Version-control policy

Read this policy before branching, committing, amending, splitting, stacking, publishing, or handling the `ship it` shortcut.

## Operating model

- Use GitButler (`but`) for version-control inspection and write operations, including status, diffs, branching, committing, pushing, and history edits.
- Use the installed GitButler skill as the source of truth for command recipes and syntax. Consult it before guessing flags, using `--help`, or translating Git habits directly.
- Assume multiple agents may be working in this repository. Do not move, amend, squash, discard, commit, push, or otherwise modify another agent's work unless the user asks.
- Create and use a dedicated GitButler branch automatically for each task; do not work directly on the target branch. Commit only changes that belong to the session.
- Push and open the task's pull request as part of the normal shipping workflow.
- Keep commit messages and pull request descriptions succinct: explain what changed, why it changed, and any important decision.

## Commit selected changes

For requests to commit only specific changes on a new branch, follow the selected-changes fast path in the GitButler skill. After the commit succeeds, stop and summarize; inspect status or diffs again only when the command output omits information the task needs.

## Amend local fixes into the right commits

- Amend a small cleanup or follow-up fix into an unpublished local commit when the change clearly belongs with that commit's intent.
- Create a separate fixup commit only when the user asks.
- Use GitButler to move the relevant changes into the commit where they belong.
- Ask before rewriting pushed, reviewed, shared, or ambiguous history.

## Split unrelated changes into separate commits

- If one file contains unrelated changes, split it by hunk instead of committing the whole file.
- Keep tests with the behavior they verify.
- Split generated output, documentation-only edits, or mechanical cleanup into separate commits when each commit remains coherent on its own.
- If the split is ambiguous, summarize the options before committing.

## Name branches

Use Gitflow-style names for branch names only; this does not imply adopting the Gitflow release process.

- For work not tied to a GitHub issue, use `<type>/<short-description>` (for example, `feat/add-budget-import` or `chore/update-dependencies`).
- For work that addresses or completes a GitHub issue, use `issue-<number>/<short-description>` (for example, `issue-45/api-contract-testing`), regardless of the work type.
- Keep names lowercase, concise, and kebab-case.

## Create stacked branches

- If the session depends on another in-flight branch, stack its branch on top of that dependency instead of mixing the changes.
- In a stack, put commits on the branch where they belong.
- Ask before moving commits onto lower, pushed, reviewed, or shared branches.
- Use `but move` for branch stacking and restacking. Do not recreate branches to simulate stacking.

## Write commit messages

Follow the `type(scope): summary` convention.

## Commit checkpoints

- Commit after a working checkpoint, when the requested change is complete and relevant checks have passed or been reported.
- Treat checkpoint commits as local savepoints, not final review history.
- When the user asks to tidy history, use GitButler to squash, reword, and move changes between commits where appropriate.
- Tidy only unpublished local history unless the user explicitly authorizes changing pushed or shared history.

## Publish through a pull request

- Create the task's pull request automatically when the work reaches a reviewable checkpoint. Follow the GitButler skill's pull-request recipe so the branch is pushed and the pull request is created in one operation.
- Use `but pr` for pull-request creation and stack-aware management; do not land directly onto the target branch.
- Provide a meaningful, succinct title and description rather than relying on branch-name defaults.
- Include relevant GitHub issue references in the description so GitHub can associate the work with those issues.

## Handle `ship it`

When the user says `ship it`:

1. Commit the remaining changes on the dedicated branch, creating the branch if needed.
2. Create the pull request with a meaningful title and description if it does not already exist.
3. After checks pass, merge the pull request with a merge commit and delete its branch.
4. Close each issue explicitly addressed by the task or referenced by the pull request, noting the resolving pull request. Leave ambiguous or merely related issues open.

Treat `ship it` as approval to commit, open, merge, and close clearly addressed issues without asking again, unless something risky or surprising changed.
