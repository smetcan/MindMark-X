import { defineConfig } from "drizzle-kit";
import path from "path";

const dbUrl = process.env.DB_PATH
  ? `file:${path.resolve(process.env.DB_PATH)}`
  : "file:sqlite.db";

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: dbUrl,
  },
});
