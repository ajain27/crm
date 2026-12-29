// Standalone weekly pull script for Public Records across MI, GA, OH, OK, WA.
// Can be run locally (`node scripts/pull-public-records.mjs`) or via GitHub Actions.

import dotenv from "dotenv";
import { runWeeklyPublicRecordsSync } from "../api/_lib/publicRecords/weeklySync.js";

dotenv.config({ path: ".env.local" });

async function main() {
  const statesArg = process.argv
    .slice(2)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  console.log(
    `Starting weekly Public Records pull (${statesArg.length ? statesArg.join(", ") : "MI, GA, OH, OK, WA"})...`,
  );

  const summary = await runWeeklyPublicRecordsSync({
    ...(statesArg.length ? { states: statesArg } : {}),
  });

  console.log(
    `Completed week ${summary.pullWeek}: ${summary.totalFetched} total fetched, ${summary.totalNew} new.`,
  );
  for (const [state, info] of Object.entries(summary.globalMeta.states)) {
    console.log(
      `  ${state}: ${info.ok ? `${info.fetchedCount} fetched (${info.newCount} new)` : `ERROR: ${info.error}`}`,
    );
  }

  const results = Object.values(summary.results);
  if (results.some((r) => r.ok && !r.persisted)) {
    throw new Error(
      "Nothing was saved: set the FIREBASE_SERVICE_ACCOUNT_BASE64 secret.",
    );
  }
  if (results.some((r) => !r.ok)) throw new Error("Some states failed.");
}

main().catch((err) => {
  console.error("Weekly public records pull failed:", err);
  process.exit(1);
});
