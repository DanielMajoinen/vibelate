import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// Example table. Replace it with your own schema, then run `pnpm db:generate`.
export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("items_created_at_idx").on(table.createdAt)],
);
