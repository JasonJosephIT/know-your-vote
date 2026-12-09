"use client";

import { useRouter } from "next/navigation";
import { CountyPicker } from "@/components/features/CountyPicker";
import { writeCountyCookie } from "@/lib/district-cookie";

/* The county-only save path (P1-10, spec rev3 §5.1): picking a covered
   county writes kyv.county -- only on this explicit press, never from a
   shared link -- and the roster re-renders for it. The DistrictChip's
   "Forget my district" clears it together with kyv.district. */
export function SaveCountyPicker() {
  const router = useRouter();
  return (
    <CountyPicker
      onPick={(county) => {
        writeCountyCookie({ state: "FL", countyFips: county.fips });
        router.refresh();
      }}
    />
  );
}
