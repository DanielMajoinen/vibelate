import { migrateDatabase } from "./migrator.js";

const databaseUrl =
  process.env.DATABASE_URL ??
  (process.env.NODE_ENV === "production"
    ? undefined
    : "postgres://app_template:app_template@localhost:5432/app_template");

if (!databaseUrl) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

try {
  await migrateDatabase(databaseUrl);
  console.log("Migrations applied");
} catch (error) {
  // Driver messages can contain connection details; report only safe error codes.
  const code = error instanceof Error && "code" in error ? String(error.code) : "";
  console.error(
    `Migration failed${/^[A-Z0-9_]+$/.test(code) ? ` (${code})` : ""}; check database logs`,
  );
  process.exitCode = 1;
}
