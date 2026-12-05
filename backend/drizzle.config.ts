import { defineConfig } from "drizzle-kit";

process.loadEnvFile();

export default defineConfig({
  out: "./db/migrations",
  schema: "./db/schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    // Direct (unpooled) URL: Neon recommends it for schema changes.
    url: process.env.DATABASE_URL_UNPOOLED!,
  },
});
