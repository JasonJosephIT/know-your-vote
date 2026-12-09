"use client";

import { useState } from "react";
import { initialsFor } from "@/lib/official-ui";

/* The portrait slot on an official card (P1-10, H07). The eligibility rule
   lives server-side (portraitEligible); this piece owns the one thing only
   a browser can know -- whether the image actually loaded. A fetch failure
   falls back to the same initials block, at the same size, so the person is
   never dropped or reordered (T09). Same crop and dimensions for everyone. */
export function OfficialPortraitImg({
  src,
  name,
  px = 72,
}: {
  src: string;
  name: string;
  px?: number;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return <InitialsBlock name={name} px={px} />;
  return (
    /* eslint-disable-next-line @next/next/no-img-element -- portraits are
        pre-cropped source images with provenance, not our own bucket
        derivatives; the fallback above is the failure policy. */
    <img
      src={src}
      alt=""
      width={px}
      height={px}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="aspect-square rounded-md border border-border bg-surface-muted object-cover"
      style={{ width: px, height: px }}
    />
  );
}

export function InitialsBlock({ name, px = 72 }: { name: string; px?: number }) {
  return (
    <div
      aria-hidden
      className="flex aspect-square items-center justify-center rounded-md border border-border bg-surface-muted text-heading text-on-surface-muted"
      style={{ width: px, height: px }}
    >
      {initialsFor(name)}
    </div>
  );
}
