"use client";

import { useEffect, useState } from "react";
import { usePortfolio } from "@/lib/store";
import { krDateLabel, relTime } from "@/lib/quotes";

/** "시세 · 미국 3분 전 · 국내 12/17 종가 [↻]" — 시세가 언제 기준인지 표시 */
export function PriceFreshness({ className = "" }: { className?: string }) {
  const { portfolio, quoteStatus, refreshQuotes } = usePortfolio();
  const meta = portfolio.investing.priceMeta;
  const hasKr = portfolio.investing.holdings.some((h) => h.market === "KR");
  const hasUs = portfolio.investing.holdings.some((h) => h.market === "US");
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 60_000); // 상대 시간 갱신
    return () => clearInterval(t);
  }, []);

  if (!hasKr && !hasUs) return null;

  const parts: string[] = [];
  if (hasUs) parts.push(meta?.usAsOf ? `미국 ${relTime(meta.usAsOf)}` : "미국 —");
  if (hasKr) parts.push(meta?.krAsOf ? `국내 ${krDateLabel(meta.krAsOf)}` : "국내 —");

  return (
    <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${className}`}>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-2.5 py-1 text-fg-2">
        <span
          className={`size-1.5 rounded-full ${quoteStatus.loading ? "animate-pulse bg-neon-amber" : quoteStatus.error ? "bg-up" : "bg-accent shadow-[0_0_6px_var(--accent)]"}`}
          aria-hidden
        />
        시세 · {parts.join(" · ")}
        <button
          onClick={() => refreshQuotes(true)}
          disabled={quoteStatus.loading}
          className="ml-0.5 text-accent transition hover:brightness-125 disabled:opacity-40"
          aria-label="시세 새로고침"
          title={meta ? `마지막 갱신 ${relTime(meta.fetchedAt)} · 1시간마다 자동 갱신` : "시세 불러오기"}
        >
          <span className={quoteStatus.loading ? "inline-block animate-spin" : ""}>↻</span>
        </button>
      </span>
      {quoteStatus.error && !quoteStatus.loading && <span className="text-neon-amber">{quoteStatus.error}</span>}
    </div>
  );
}
