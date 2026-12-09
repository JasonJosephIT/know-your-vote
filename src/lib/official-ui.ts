/* Pure presentation policy for the officials surfaces (P1-10/P1-11/P1-18;
   owner: E). One place for the rules the cards and lists must not
   re-invent, and the seam the verify script drives.

   Portrait policy is H07 verbatim: an official government portrait, or any
   other image ONLY with founder confirmation (photo_confirmed_at), else
   initials. Nothing about a person's prominence, party or photo presence
   changes their size or place in a list. */

import type {
  OfficialPortrait,
  PositionType,
} from "../types/schema.ts";
import type { DirectoryRow } from "./officials.ts";
import { POSITION_TYPES } from "./officials-positions.ts";

/** H07: official portrait, or another image the founder has confirmed. */
export function portraitEligible(portrait: OfficialPortrait | null): boolean {
  if (!portrait) return false;
  if (portrait.photo_source_kind === "official_portrait") return true;
  return portrait.photo_confirmed_at !== null;
}

/** Initials from a display name: first and last word, capped at two. */
export function initialsFor(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0] ?? "?";
  const last = words.length > 1 ? (words[words.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

export type DirectoryGroup = {
  positionType: PositionType;
  label: string;
  rowCount: number;
  rows: DirectoryRow[];
};

/* Display name for a position type. Covered groups carry a curated label
   from the loader ("U.S. Senator"); reserved groups carry their status
   ("Not yet covered" / "Coming in a later update"), so their heading comes
   from the type itself -- the office is named, then its coverage status
   (§5.3: never imply a hidden office does not exist). */
export function prettifyPositionType(type: PositionType): string {
  return type
    .split("_")
    .map((w) => (w === "us" ? "U.S." : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

/* Group rows under every vocabulary group, in the one fixed display order
   (H08). Rows keep the loader's seat order within a group; a group with no
   rows still renders, labelled "Not yet covered" / "Coming in a later
   update" -- the office is never implied to not exist (§5.3). */
export function groupDirectoryRows(
  rows: DirectoryRow[],
  groups: Array<{ positionType: PositionType; label: string; rowCount: number }>
): DirectoryGroup[] {
  const order = new Map(POSITION_TYPES.map((t, i) => [t, i]));
  return groups
    .slice()
    .sort((a, b) => (order.get(a.positionType) ?? 99) - (order.get(b.positionType) ?? 99))
    .map((g) => ({
      ...g,
      rows: rows.filter((r) => r.office.position_type === g.positionType),
    }));
}
