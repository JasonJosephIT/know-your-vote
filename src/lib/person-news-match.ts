/* Person <-> news matching glue (P1-17, spec rev3 §7 "News and neutrality";
   owner: F).

   Deterministic name matching only — no LLM guesses (§8). The matcher
   classifies an item against one person at a time and returns the §6
   relation vocabulary (`named` / `related`) with the match basis and the
   matcher version the association row will record. It never fans
   race-level related news out to every current official as if they were
   named (§7), and it never invents a "main" person for a multi-name
   article: each named person matches independently.

   Ambiguity rules (T08):
     - a full name (or reviewed alias) in the title is `named`;
     - the same in the summary/body is `named` with a weaker basis;
     - a surname alone is `related` — and stays `related` even when other
       context suggests the person, because a shared surname is exactly the
       case a review queue exists for;
     - when the surname also matches another known person's name, it is
       `related` with an explicit ambiguity basis, never `named`.

   This module is pure and local: it produces association candidates for
   review/staging. Writing official_person_news rows is ingest work with
   its own verification path, never a side effect of a read. */

export const MATCHER_VERSION = "person-news-match-v1";

export type MatchRelation = "named" | "related" | "none";

export type MatchResult = {
  relation: MatchRelation;
  /** Stable basis string recorded on the association row (§6 match basis). */
  basis: string | null;
  matcherVersion: string;
};

export type PersonNames = {
  display_name: string;
  legal_name?: string | null;
  aliases?: readonly string[];
};

const NONE: MatchResult = {
  relation: "none",
  basis: null,
  matcherVersion: MATCHER_VERSION,
};

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[""\u2018\u2019]/g, "'");
}

function wordPattern(phrase: string): RegExp {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}])`, "iu");
}

function allNames(person: PersonNames): string[] {
  return [person.display_name, person.legal_name ?? "", ...(person.aliases ?? [])]
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);
}

function surnameOf(full: string): string {
  const words = normalize(full).split(/\s+/).filter(Boolean);
  const last = words[words.length - 1] ?? "";
  /* Suffixes are not surnames ("Jr.", "III"); fall back to the previous. */
  return /^(jr|sr|ii|iii|iv|v)$/.test(last) ? (words[words.length - 2] ?? last) : last;
}

export function matchNewsToPerson(
  item: { title: string; summary?: string | null },
  person: PersonNames,
  others: readonly PersonNames[] = []
): MatchResult {
  const title = normalize(item.title);
  const summary = normalize(item.summary ?? "");
  const names = allNames(person);

  for (const n of names) {
    if (wordPattern(normalize(n)).test(title)) {
      return { relation: "named", basis: `full-name-in-title:${n}`, matcherVersion: MATCHER_VERSION };
    }
  }
  for (const n of names) {
    if (summary && wordPattern(normalize(n)).test(summary)) {
      return { relation: "named", basis: `full-name-in-summary:${n}`, matcherVersion: MATCHER_VERSION };
    }
  }

  const surname = surnameOf(person.display_name);
  if (surname.length < 3) return NONE;
  const surnameHit = wordPattern(surname).test(title) || (summary && wordPattern(surname).test(summary));
  if (!surnameHit) return NONE;

  /* A surname alone is related — never named. If the surname also appears
     in another known person's name, the ambiguity is recorded, not
     guessed away. */
  const ambiguous = others.some((o) => o !== person && surnameOf(o.display_name) === surname);
  return {
    relation: "related",
    basis: ambiguous ? `ambiguous-surname:${surname}` : `surname-only:${surname}`,
    matcherVersion: MATCHER_VERSION,
  };
}
