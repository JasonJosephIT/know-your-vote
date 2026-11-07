/* P1-08 officials balance and skew audit (spec §7 "News and neutrality",
   ticket P1-08; issue 08). Reports, never edits.

   Per body: actions per member, and a diagnostic note for any member below
   half the body median ("check pipeline"). The half-median flag is a
   DIAGNOSTIC TRIGGER only — never permission to adjust counts (§7). The
   report may classify gaps as pipeline_gap / real_world_skew / unclear
   ONLY after the §2 source check (pending review rows included, alias
   variants and equal outside searches over the same window recorded for
   both low and high baselines). Until that outside-index evidence exists,
   the classification is `unclear` and no real-world claim is made.

   Exit semantics (superseding old issue 08 "exit 0 always"): transport,
   parser and audit-write failures exit NONZERO; a successfully produced
   skew warning alone exits 0. Reports go to system temp — never
   docs/post-election/ (no auto-generated docs during ordinary verify).

   This verifier self-tests on synthetic bodies, then audits real staged
   counts when /tmp/kyv-officials-staging carries any. The person-news half
   of the audit needs P1-17's association data (packet F) — recorded as
   pending, not faked.

   Run: node scripts/verify-officials-balance.ts */

import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export interface BodyActivity {
  bodyKey: string;
  dataset: "votes" | "sponsorship" | "roster";
  perMember: Array<{ personId: string; count: number }>;
  reconciliationComplete: boolean;
}

export interface BalanceFinding {
  bodyKey: string;
  personId: string;
  count: number;
  median: number;
  belowHalfMedian: boolean;
  note: string;
}

export interface SkewClassification {
  status: "pipeline_gap" | "real_world_skew" | "unclear";
  reason: string;
}

export function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/* The half-median diagnostic: a trigger to CHECK THE PIPELINE (missing
   feed, alias), never to pad or trim (§7). */
export function balanceFindings(body: BodyActivity): BalanceFinding[] {
  const counts = body.perMember.map((m) => m.count);
  const med = median(counts);
  return body.perMember.map((m) => ({
    bodyKey: body.bodyKey,
    personId: m.personId,
    count: m.count,
    median: med,
    belowHalfMedian: m.count < med / 2,
    note: m.count < med / 2 ? "check pipeline (diagnostic only — never pad or trim)" : "",
  }));
}

/* §2 gate: a real-world-skew claim needs outside-index evidence over the
   same window for BOTH baselines, pending-review rows included. Without
   it the honest classification is `unclear`. */
export function classifySkew(
  body: BodyActivity,
  outsideIndexEvidence: { lowBaselineHits: number | null; highBaselineHits: number | null; recordedAt: string | null }
): SkewClassification {
  if (!body.reconciliationComplete) {
    return { status: "pipeline_gap", reason: "body reconciliation incomplete — activity counts are not evidence of attention" };
  }
  if (outsideIndexEvidence.lowBaselineHits === null || outsideIndexEvidence.highBaselineHits === null) {
    return {
      status: "unclear",
      reason: "outside-index equal-search evidence missing (web search unavailable in this environment) — no real-world claim",
    };
  }
  return { status: "unclear", reason: "evidence recorded; review before any real-world classification" };
}

function reportPath(): string {
  const dir = path.join(tmpdir(), "kyv-officials-audit");
  mkdirSync(dir, { recursive: true });
  return path.join(dir, `officials-balance-${new Date().toISOString().slice(0, 10)}.md`);
}

function loadStaged(): BodyActivity[] {
  const stagingRoot = path.join(tmpdir(), "kyv-officials-staging");
  const out: BodyActivity[] = [];
  if (!existsSync(stagingRoot)) return out;
  for (const sub of readdirSync(stagingRoot)) {
    const dir = path.join(stagingRoot, sub);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      if (!f.endsWith(".json")) continue;
      try {
        const data = JSON.parse(readFileSync(path.join(dir, f), "utf8"));
        if (Array.isArray(data.perMemberCounts)) {
          out.push({
            bodyKey: `us-house:${f}`,
            dataset: "votes",
            perMember: data.perMemberCounts.map((m: { member: string; cells: number }) => ({
              personId: m.member,
              count: m.cells,
            })),
            /* Staged dry-run evidence is never a completed reconciliation. */
            reconciliationComplete: false,
          });
        }
      } catch {
        /* A corrupt staging file is an audit-write/read failure -> the
           caller exits nonzero (below). */
        throw new Error(`audit read failure: ${path.join(dir, f)}`);
      }
    }
  }
  return out;
}

function syntheticBodies(): BodyActivity[] {
  return [
    {
      bodyKey: "synthetic-balanced",
      dataset: "votes",
      perMember: [
        { personId: "a", count: 10 },
        { personId: "b", count: 12 },
        { personId: "c", count: 8 },
      ],
      reconciliationComplete: true,
    },
    {
      bodyKey: "synthetic-gap",
      dataset: "votes",
      perMember: [
        { personId: "a", count: 20 },
        { personId: "b", count: 22 },
        { personId: "c", count: 1 },
      ],
      reconciliationComplete: true,
    },
  ];
}

let failed = false;
function must(name: string, ok: boolean, detail: string): void {
  if (ok) {
    console.log(`PASS  ${name}`);
  } else {
    failed = true;
    console.error(`FAIL  ${name}\n      ${detail}`);
  }
}

/* ---- self-test on synthetic bodies ---- */
const synth = syntheticBodies();
const balanced = balanceFindings(synth[0]);
must("balanced body flags nobody", balanced.every((f) => !f.belowHalfMedian), JSON.stringify(balanced));
const gapped = balanceFindings(synth[1]);
must(
  "member below half the body median gets a check-pipeline note",
  gapped.find((f) => f.personId === "c")?.belowHalfMedian === true &&
    /check pipeline/.test(gapped.find((f) => f.personId === "c")?.note ?? ""),
  JSON.stringify(gapped)
);
must(
  "incomplete reconciliation classifies as pipeline_gap, never real-world skew",
  classifySkew({ ...synth[0], reconciliationComplete: false }, { lowBaselineHits: 5, highBaselineHits: 50, recordedAt: "now" }).status ===
    "pipeline_gap",
  "wrong classification"
);
must(
  "missing outside-index evidence keeps classification at unclear",
  classifySkew(synth[0], { lowBaselineHits: null, highBaselineHits: null, recordedAt: null }).status === "unclear",
  "claimed real-world skew without outside-index evidence"
);

/* ---- real staged counts (if any) ---- */
let bodies: BodyActivity[] = [];
try {
  bodies = loadStaged();
} catch (e) {
  console.error(`FAIL  audit read: ${(e as Error).message}`);
  failed = true;
}

const lines: string[] = [
  `# Officials balance report`,
  ``,
  `Generated ${new Date().toISOString()} by scripts/verify-officials-balance.ts.`,
  `Diagnostic only: fix pipeline gaps (feeds, aliases, equal effort) — never pad or trim (§7).`,
  `Real-world skew claims require the §2 outside-index check; below-classifications stay 'unclear' without it.`,
  ``,
];
for (const body of [...synth, ...bodies]) {
  lines.push(`## ${body.bodyKey} (${body.dataset}, reconciliation ${body.reconciliationComplete ? "complete" : "INCOMPLETE"})`, ``);
  lines.push(`| member | actions | body median | flag |`, `|---|---|---|---|`);
  for (const f of balanceFindings(body)) {
    lines.push(`| ${f.personId} | ${f.count} | ${f.median} | ${f.belowHalfMedian ? "check pipeline" : ""} |`);
  }
  const cls = classifySkew(body, { lowBaselineHits: null, highBaselineHits: null, recordedAt: null });
  lines.push(``, `Skew classification: **${cls.status}** — ${cls.reason}`, ``);
}
lines.push(
  `## Person-news source check (§2)`,
  ``,
  `PENDING: needs P1-17's person/news association data (packet F). Equal outside-index`,
  `searches for low and high baselines over the same 30-day window must be recorded`,
  `(query, time, hit counts, feed/matcher version) before any real-world classification.`,
  ``,
  `Reminder: a warning here never fails release; a transport/parser/audit-write failure does.`,
  ``
);

let writeOk = true;
try {
  writeFileSync(reportPath(), lines.join("\n"));
  console.log(`report: ${reportPath()}`);
} catch (e) {
  console.error(`FAIL  audit write: ${(e as Error).message}`);
  writeOk = false;
}

/* Exit semantics: skew warnings alone pass; operational failures fail. */
if (failed || !writeOk) {
  console.error("\nofficials-balance: operational failure (nonzero exit)");
  process.exit(1);
}
console.log("\nofficials-balance: warnings may exist above; no operational failure (exit 0).");
