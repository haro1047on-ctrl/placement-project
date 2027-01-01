/**
 * Seed script: `npm run seed`
 *
 * With DATABASE_URL set: creates the schema if absent, truncates the three
 * dataset tables, inserts the deterministic fictional dataset
 * (2,500 records / 4,200 documents / 650 quality entries), seeds the users
 * note rows, and prints verified row counts from the database.
 *
 * Without DATABASE_URL: prints the dataset counts and setup instructions —
 * the app itself runs fine in in-memory demo mode with no database.
 */
import { generateDataset } from "../src/lib/seed-data.ts";
import { seedDatabase } from "../src/lib/store.ts";

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    const { records, documents, log } = generateDataset();
    console.log("DATABASE_URL is not set — nothing to seed.");
    console.log(
      `Fictional dataset ready: ${records.length} company records, ` +
        `${documents.length} documents, ${log.length} quality entries.`,
    );
    console.log("");
    console.log("Options:");
    console.log("  1. Just run the app:  npm run dev   (in-memory demo mode, seeded automatically)");
    console.log("  2. Use Postgres:      cp .env.example .env.local, set DATABASE_URL,");
    console.log("                        then run:  DATABASE_URL=<url> npm run seed");
    console.log("     (On Vercel + Neon, DATABASE_URL is set for you and the app");
    console.log("      creates + seeds tables on first request if empty.)");
    return;
  }

  console.log("Seeding Postgres from DATABASE_URL (schema + truncate + insert)…");
  const counts = await seedDatabase(url);
  console.log(
    `Done. Verified counts — records: ${counts.records}, ` +
      `documents: ${counts.documents}, quality_log: ${counts.log}.`,
  );
  if (counts.records !== 2500 || counts.documents !== 4200 || counts.log !== 650) {
    console.error("WARNING: counts differ from the expected 2500 / 4200 / 650.");
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Seed failed:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
