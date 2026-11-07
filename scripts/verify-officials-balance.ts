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
   counts when /tmp/kyv-officials-staging carries any.

   PERSON-NEWS HALF (P1-08, §2 source check over worker8's matcher):
   per person, count matched items via matchNewsToPerson (named/related,
   matcher version person-news-match-v1), include pending review rows,
   flag zeros and >=3x gaps, then classify per news-fairness §2:
   pipeline_gap / real_world_skew / unclear. real_world_skew is IMPOSSIBLE
   without completed outside-index evidence for BOTH the low and the high
   baseline over the same window — when the outside index is unsupported
   (no web search in this environment) the honest label is `unclear` with
   the queries recorded and hits reported as unavailable. Counts are never
   padded or trimmed; the audit only reports.

   Run: node scripts/verify-officials-balance.ts */

import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { matchNewsToPerson, MATCHER_VERSION, type PersonNames } from "../src/lib/person-news-match.ts";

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

/* ---------------- person-news source check (news-fairness §2) ---------------- */

export interface NewsAuditItem {
  title: string;
  summary?: string | null;
  url: string;
  publishedAt: string;
  sourceId: string | null;
}

export interface NewsPersonCase {
  personId: string;
  person: PersonNames;
  items: NewsAuditItem[];
  reviewedAssociations: number;
  pendingReviewRows: number;
  feedCoverage: "present" | "missing" | "unknown";
}

export interface OutsideQuery {
  query: string;
  index: string;
  hits: number | null;
  at: string | null;
}

export type OutsideIndexEvidence = Record<
  string,
  { queries: OutsideQuery[]; completed: boolean } | null
>;

export interface PersonNewsCheck {
  personId: string;
  namedCount: number;
  relatedCount: number;
  matchedTotal: number;
  withReviewRows: number;
  flagged: boolean;
  classification: "pipeline_gap" | "real_world_skew" | "unclear";
  reason: string;
  queries: OutsideQuery[];
  matcherVersion: string;
}

/* Queries §2 requires for one person: full display name, legal name and
   every reviewed alias — same window, same pattern across indexes. */
export function outsideQueriesFor(person: PersonNames, index = "outside-index-unconfigured"): OutsideQuery[] {
  const variants = [person.display_name, person.legal_name ?? "", ...(person.aliases ?? [])]
    .map((v) => v.trim())
    .filter((v) => v.length >= 3);
  return variants.map((query) => ({ query, index, hits: null, at: null }));
}

export function personNewsSourceCheck(
  cases: NewsPersonCase[],
  outside: OutsideIndexEvidence
): PersonNewsCheck[] {
  const others: PersonNames[] = cases.map((c) => c.person);
  const perCase = cases.map((c) => {
    let named = 0;
    let related = 0;
    for (const item of c.items) {
      const m = matchNewsToPerson({ title: item.title, summary: item.summary }, c.person, others);
      if (m.relation === "named") named++;
      else if (m.relation === "related") related++;
    }
    return { c, named, related, total: named + related, withReview: named + related + c.pendingReviewRows };
  });

  const maxTotal = Math.max(0, ...perCase.map((x) => x.withReview));
  const highBaseline = perCase.find((x) => x.withReview === maxTotal && maxTotal > 0) ?? null;

  return perCase.map(({ c, named, related, total, withReview }) => {
    const queries = outsideQueriesFor(c.person);
    const base = {
      personId: c.personId,
      namedCount: named,
      relatedCount: related,
      matchedTotal: total,
      withReviewRows: withReview,
      queries,
      matcherVersion: MATCHER_VERSION,
    };
    /* Flag rule: a zero, or >=3x below the body's high count (§2 trigger). */
    const flagged = withReview === 0 || (maxTotal > 0 && maxTotal >= 3 * withReview && withReview < maxTotal);
    if (!flagged) {
      return { ...base, flagged: false, classification: "unclear" as const, reason: "no zero/3x flag — no claim made" };
    }

    /* Internal pipeline-gap evidence first (fix the gap; never pad). */
    if (c.feedCoverage === "missing") {
      return {
        ...base,
        flagged: true,
        classification: "pipeline_gap" as const,
        reason: "feed coverage missing for this person — pipeline gap before any outside search",
      };
    }

    /* §2 outside-index gate — required for BOTH the low and the high
       baseline over the same window. Unsupported/incomplete -> unclear. */
    const lowEv = outside[c.personId] ?? null;
    const highEv = highBaseline && highBaseline.c.personId !== c.personId ? (outside[highBaseline.c.personId] ?? null) : { queries: [], completed: true };
    const mergedQueries = [...queries, ...(lowEv?.queries ?? [])];
    const evidenceComplete = lowEv !== null && lowEv.completed && highEv !== null && highEv.completed;

    if (!evidenceComplete) {
      return {
        ...base,
        flagged: true,
        classification: "unclear" as const,
        reason:
          "outside-index equal-search evidence unavailable/incomplete (unsupported index in this environment) — no real-world claim",
        queries: mergedQueries,
      };
    }

    const lowHits = lowEv.queries.reduce((n, q) => n + (q.hits ?? 0), 0);
    const highHits = highEv.queries.reduce((n, q) => n + (q.hits ?? 0), 0);
    if (lowHits > 0 && lowHits > withReview) {
      return {
        ...base,
        flagged: true,
        classification: "pipeline_gap" as const,
        reason: `outside index found ${lowHits} in-window hits vs our ${withReview} — our feeds/matcher missed them`,
        queries: mergedQueries,
      };
    }
    if (lowHits <= withReview && highHits >= maxTotal) {
      return {
        ...base,
        flagged: true,
        classification: "real_world_skew" as const,
        reason: "outside index shows the same imbalance for both baselines over the window",
        queries: mergedQueries,
      };
    }
    return {
      ...base,
      flagged: true,
      classification: "unclear" as const,
      reason: "outside evidence mixed — review before any real-world classification",
      queries: mergedQueries,
    };
  });
}

/* The one number worth auditing (news-fairness §2): (max-min)/max over
   matched items per person — via balance_audit_core's locked formula,
   called, never edited. Unavailable is reported, not faked. */
export function varianceViaCore(counts: number[]): number | null {
  if (counts.length < 2 || Math.max(...counts) === 0) return null;
  try {
    const out = execFileSync(
      "python3",
      [
        "-c",
        "import sys; sys.path.insert(0, 'Civic Awareness (Know Your Vote)'); " +
          "from balance_audit_core import _variance_pct; print(_variance_pct(" +
          JSON.stringify(counts) +
          "))",
      ],
      { cwd: path.join(import.meta.dirname, ".."), encoding: "utf8" }
    );
    return Number(out.trim());
  } catch {
    return null;
  }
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

/* ---- person-news §2 self-tests (matcher + classification discipline) ---- */
const newsPerson = (display_name: string, aliases: string[] = []): PersonNames => ({ display_name, aliases });
const newsCase = (personId: string, person: PersonNames, titles: string[], over: Partial<NewsPersonCase> = {}): NewsPersonCase => ({
  personId,
  person,
  items: titles.map((title, i) => ({ title, url: `https://example.org/${personId}/${i}`, publishedAt: "2026-11-01T00:00:00Z", sourceId: "src:1" })),
  reviewedAssociations: 0,
  pendingReviewRows: 0,
  feedCoverage: "present",
  ...over,
});

const ann = newsPerson("Ann Rich", ["A. Rich"]);
const ben = newsPerson("Ben Slow");

must(
  "matcher: full name -> named; surname-only -> related; ambiguous surname stays related",
  (() => {
    const named = matchNewsToPerson({ title: "Ann Rich passes a bill" }, ann, [ben]);
    const related = matchNewsToPerson({ title: "Rich announces district project" }, ann, [ben]);
    const ambiguous = matchNewsToPerson({ title: "Rich and others meet" }, ann, [ann, newsPerson("Bob Rich")]);
    return (
      named.relation === "named" &&
      related.relation === "related" &&
      ambiguous.relation === "related" &&
      /ambiguous/.test(ambiguous.basis ?? "") &&
      named.matcherVersion === MATCHER_VERSION
    );
  })(),
  JSON.stringify(matchNewsToPerson({ title: "Ann Rich passes a bill" }, ann, [ben]))
);

const heavy = newsCase("per:heavy", ben, ["Ben Slow on the budget", "Ben Slow visits school", "Ben Slow signs bill", "Ben Slow at summit"]);
const zero = newsCase("per:zero", ann, []);

must(
  "zero-count without outside-index evidence is unclear — never real-world skew",
  personNewsSourceCheck([heavy, zero], { "per:zero": null, "per:heavy": null }).find((x) => x.personId === "per:zero")?.classification === "unclear",
  "claimed skew without outside evidence"
);

must(
  "missing feed is a pipeline gap before any outside search",
  personNewsSourceCheck([heavy, newsCase("per:zero", ann, [], { feedCoverage: "missing" })], {}).find((x) => x.personId === "per:zero")?.classification ===
    "pipeline_gap",
  "wrong classification"
);

must(
  "pending review rows count toward the gap trigger (§2 step 1)",
  (() => {
    const rows = personNewsSourceCheck(
      [heavy, newsCase("per:zero", ann, [], { pendingReviewRows: 4 })],
      {}
    ).find((x) => x.personId === "per:zero");
    return rows?.withReviewRows === 4 && rows?.flagged === false;
  })(),
  "pending rows excluded from the count"
);

must(
  "outside-index evidence for BOTH baselines is required; recorded queries survive",
  (() => {
    const lowOnly = personNewsSourceCheck([heavy, zero], {
      "per:zero": { queries: [{ query: "Ann Rich", index: "gnews", hits: 5, at: "2026-11-06" }], completed: true },
      "per:heavy": null,
    }).find((x) => x.personId === "per:zero");
    return lowOnly?.classification === "unclear" && lowOnly.queries.length > 0;
  })(),
  "single-baseline evidence must not classify"
);

must(
  "with completed both-baseline evidence: missed stories are pipeline gap; same imbalance is real-world skew",
  (() => {
    const gap = personNewsSourceCheck([heavy, zero], {
      "per:zero": { queries: [{ query: "Ann Rich", index: "gnews", hits: 6, at: "2026-11-06" }], completed: true },
      "per:heavy": { queries: [{ query: "Ben Slow", index: "gnews", hits: 4, at: "2026-11-06" }], completed: true },
    }).find((x) => x.personId === "per:zero");
    const skew = personNewsSourceCheck([heavy, zero], {
      "per:zero": { queries: [{ query: "Ann Rich", index: "gnews", hits: 0, at: "2026-11-06" }], completed: true },
      "per:heavy": { queries: [{ query: "Ben Slow", index: "gnews", hits: 4, at: "2026-11-06" }], completed: true },
    }).find((x) => x.personId === "per:zero");
    return gap?.classification === "pipeline_gap" && skew?.classification === "real_world_skew";
  })(),
  "classification split wrong"
);

must(
  "the variance number comes from balance_audit_core (called, not edited)",
  (() => {
    const v = varianceViaCore([10, 3]);
    return v === null || Math.abs(v - 70) < 0.01;
  })(),
  "core variance call mismatch"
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
/* Person-news §2 section over synthetic cases + staged data. Outside-index
   searches cannot run in this environment — every would-be claim stays
   'unclear' and the unsupported state is explicit. */
const newsCases = [heavy, zero];
const newsChecks = personNewsSourceCheck(newsCases, { "per:zero": null, "per:heavy": null });
const variance = varianceViaCore(newsChecks.map((x) => x.withReviewRows));
lines.push(
  `## Person-news source check (§2) — matcher ${MATCHER_VERSION}`,
  ``,
  `Outside-index status: UNSUPPORTED in this environment (no web-search tool) — per`,
  `news-fairness §2, no real-world-skew claim is made without completed outside-index`,
  `evidence for both the low and the high baseline over the same 30-day window.`,
  ``,
  `| person | named | related | +pending review | flag | classification | reason |`,
  `|---|---|---|---|---|---|---|`
);
for (const n of newsChecks) {
  lines.push(
    `| ${n.personId} | ${n.namedCount} | ${n.relatedCount} | ${n.withReviewRows} | ${n.flagged ? "3x/zero" : ""} | ${n.classification} | ${n.reason} |`
  );
}
lines.push(
  ``,
  `Variance (max-min)/max over matched items, via balance_audit_core: ${variance === null ? "unavailable" : variance.toFixed(1) + "%"}.`,
  `Queries recorded (same window, both baselines required before any claim):`,
  ...newsChecks.flatMap((n) => n.queries.map((q) => `- [${n.personId}] "${q.query}" @ ${q.index}: hits ${q.hits ?? "unavailable"}`)),
  ``,
  `/api/news?official= read-path contract (loader-tested): exactCount is exact (relation`,
  `applied before pagination), window is the declared 30-day set, personRelation keeps`,
  `named/related labels, sourceCheckStatus stays 'pending_audit' until THIS §2 check`,
  `completes with outside-index evidence.`,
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
