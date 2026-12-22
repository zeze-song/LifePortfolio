import { ACCOUNT_META } from "@/lib/calc";
import type { AccountType } from "@/lib/types";

export function AccountBadge({ type }: { type: AccountType }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded border border-accent/40 bg-accent/10 px-1.5 py-px text-[10px] font-bold tracking-wide text-accent">
      {ACCOUNT_META[type].label}
    </span>
  );
}
