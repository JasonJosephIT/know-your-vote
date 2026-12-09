/* P0-04: the civic-habit analytics names and their definitions agree.

   Aggregate funnel only (PRD §12, spec rev3 §4.2). This proves:
     - every name in CIVIC_HABIT_EVENTS is a member of AnalyticsEvent
       (compile-time via `satisfies`; this asserts the runtime list is
       complete and free of duplicates);
     - every name has a row in docs/post-election-metrics.md;
     - the docs keep the unmeasured-return-visit and no-fabricated-opens
       promises.

   Run: node scripts/verify-civic-metrics.ts */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CIVIC_HABIT_EVENTS } from "../src/lib/analytics.ts";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const docs = readFileSync(path.join(ROOT, "docs/post-election-metrics.md"), "utf8");

let failures = 0;
function check(name: string, ok: boolean, detail = "") {
  if (ok) console.log(`  ok  ${name}`);
  else {
    failures++;
    console.error(`FAIL  ${name}${detail ? `\n      ${detail}` : ""}`);
  }
}

check("civic habit list is non-empty", CIVIC_HABIT_EVENTS.length >= 8);
check(
  "no duplicate event names",
  new Set(CIVIC_HABIT_EVENTS).size === CIVIC_HABIT_EVENTS.length
);
for (const name of CIVIC_HABIT_EVENTS) {
  check(`docs define ${name}`, docs.includes(`\`${name}\``), "add a row to docs/post-election-metrics.md");
}
check(
  "return visits stay unmeasured without an existing mechanism",
  docs.includes("unmeasured") && docs.includes("do not add tracking to satisfy the metric")
);
check(
  "digest opens are never fabricated",
  docs.includes("Never synthesize opens")
);

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nCivic-habit metric names and definitions agree.");
