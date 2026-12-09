"use client";

import { useState } from "react";

/* The hub's share control (P1-17, H03/§5.2). Copies the canonical URL,
   which carries only public jurisdiction context (state, county, the
   stable person id) — never a raw address, ZIP or coordinate (§5.1). */
export function HubShareLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        const absolute = new URL(url, window.location.origin).toString();
        navigator.clipboard?.writeText(absolute).then(
          () => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          },
          () => setCopied(false)
        );
      }}
      className="w-fit rounded-md border border-border bg-surface px-3 py-2 text-label text-on-surface transition-colors hover:border-primary hover:text-primary"
    >
      {copied ? "Link copied" : "Share this view"}
    </button>
  );
}
