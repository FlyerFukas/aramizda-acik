import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Next.js .env.local kullaniyor; drizzle-kit'in kendisi okumadigi icin elle veriyoruz.
config({ path: ".env.local" });

export default defineConfig({
  schema: "./src/lib/db/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Sema degisikligi (DDL) icin havuzsuz baglanti daha guvenilir;
    // yoksa normaline duser.
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL!,
  },
  verbose: true,
  strict: true,
});
