import { defineConfig } from "drizzle-kit";

// One .env for the whole repo, at the root.
process.loadEnvFile("../../.env");

export default defineConfig({
  out: "./migrations",
  schema: "./schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    // Direct (unpooled) URL: Neon recommends it for schema changes.
    url: process.env.DATABASE_URL_UNPOOLED!,
  },
});
