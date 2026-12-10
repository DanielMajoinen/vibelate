# Database package

- `src/schema.ts` is the source of truth. After changing it, run `pnpm db:generate` from the repository root and commit the generated SQL in `drizzle/`.
- Never edit an applied migration; add a new one.
- Keep migrations compatible with the previous release: the migrator runs before the new API replaces the old one.
