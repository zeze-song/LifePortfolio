"use client";

import { useState } from "react";
import Link from "next/link";
import { usePortfolio } from "@/lib/store";
import { ACCOUNT_META, ACCOUNT_TYPES, ASSET_CLASS_LABEL, TAX_LIMITS, accountSummaries, investingSummary, taxBenefitStatus, trendSeries } from "@/lib/calc";
import { manwon, pct, signedPct, usd } from "@/lib/format";
import { Donut } from "@/components/charts/Donut";
import { InvestTrendChart } from "@/components/charts/TrendChart";
import { Card, Delta, Dot, Progress, Stat } from "@/components/ui";
import type { AccountType, AssetClass } from "@/lib/types";
import { AccountBadge } from "@/components/AccountBadge";
import { EmptyState } from "@/components/EmptyState";
import { PriceFreshness } from "@/components/PriceFreshness";

const CLASS_COLOR: Record<AssetClass, string> = {
  growth: "var(--c-growth)",
  dividend: "var(--c-dividend)",
  safe: "var(--c-safe)",
};
const CASH_COLOR = "var(--c-savings)";

export default function InvestingPage() {
  const { portfolio: p, fx } = usePortfolio();
  const [filter, setFilter] = useState<AccountType | "전체">("전체");

  const summaries = accountSummaries(p, fx.rate);
  const visibleAccounts = summaries.filter((s) => filter === "전체" || s.account.type === filter);
  const accountIds = new Set(visibleAccounts.map((s) => s.account.id));

  // 필터 적용된 합계: 계좌별 요약을 합산
  const all = investingSummary(p, fx.rate);
  const rows = all.rows.filter((r) => accountIds.has(r.accountId));
  const value = visibleAccounts.reduce((s, a) => s + a.value, 0);
  const cost = visibleAccounts.reduce((s, a) => s + a.cost, 0);
  const cash = visibleAccounts.reduce((s, a) => s + a.cash, 0);
  const pnl = visibleAccounts.reduce((s, a) => s + a.pnl, 0);
  const holdCost = cost - cash;
  const ret = holdCost ? (pnl / holdCost) * 100 : 0;
  const monthly = visibleAccounts.reduce((s, a) => s + a.monthly, 0);
  const byClass = (["growth", "dividend", "safe"] as AssetClass[]).map((c) => ({
    key: c,
    label: `${ASSET_CLASS_LABEL[c]}자산`,
    value: rows.filter((r) => r.assetClass === c).reduce((s, r) => s + r.value, 0),
    color: CLASS_COLOR[c],
  }));
  const maxWeight = rows.length && value > 0 ? Math.max(...rows.map((r) => r.value / value)) || 1 : 1;

  const series = trendSeries(p, fx.rate);
  const tax = taxBenefitStatus(p);
  const presentTypes = ACCOUNT_TYPES.filter((t) => p.investing.accounts.some((a) => a.type === t));

  return (
    <div className="space-y-4">
      {/* 계좌 필터 */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="계좌 유형">
        {(["전체", ...presentTypes] as const).map((t) => {
          const count = t === "전체" ? p.investing.accounts.length : p.investing.accounts.filter((a) => a.type === t).length;
          return (
            <button
              key={t}
              role="tab"
              aria-selected={filter === t}
              onClick={() => setFilter(t)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                filter === t ? "bg-accent text-accent-ink shadow-[0_0_14px_-4px_var(--accent)]" : "border border-line bg-white/[0.04] text-fg-2 hover:text-fg"
              }`}
            >
              {t} <span className={filter === t ? "opacity-70" : "text-muted"}>{count}</span>
            </button>
          );
        })}
        <div className="ml-auto flex items-center gap-3">
          <PriceFreshness />
          <Link href="/record#investing" className="text-xs font-semibold text-accent">
            + 계좌·종목 등록
          </Link>
        </div>
      </div>


      <div className="card card-pad grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label={`평가액${filter === "전체" ? "" : ` · ${filter}`}`} value={manwon(value)} sub={cash ? `예수금·CMA ${manwon(cash)} 포함` : undefined} />
        <Stat label="투자 원금" value={manwon(cost)} />
        <Stat label="평가손익" value={<Delta value={pnl}>{manwon(Math.abs(pnl))}</Delta>} />
        <Stat label="수익률" value={<Delta value={pnl}>{signedPct(ret)}</Delta>} sub={`월 적립 ${manwon(monthly)}`} />
      </div>

      {/* 계좌 카드 */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {visibleAccounts.map((s) => {
          const a = s.account;
          const irpOver = a.type === "IRP" && s.riskyShare > TAX_LIMITS.irpRiskyMax;
          return (
            <section key={a.id} className="card card-pad">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <AccountBadge type={a.type} />
                    <p className="truncate font-bold">{a.name}</p>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">{a.broker || ACCOUNT_META[a.type].desc}</p>
                </div>
                {a.type !== "CMA" && s.holdingsCount > 0 && (
                  <Delta value={s.pnl} className="text-sm">
                    {signedPct(s.ret)}
                  </Delta>
                )}
              </div>
              <p className="num mt-3 text-2xl">{manwon(s.value)}</p>
              <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs">
                <div>
                  <dt className="text-muted">{a.type === "CMA" ? "잔액" : "예수금"}</dt>
                  <dd className="num mt-0.5 text-sm">{manwon(a.cash)}</dd>
                </div>
                <div>
                  <dt className="text-muted">{a.type === "CMA" ? "연 이율" : "종목"}</dt>
                  <dd className="num mt-0.5 text-sm">{a.type === "CMA" ? `${a.cashRate}%` : `${s.holdingsCount}개`}</dd>
                </div>
                <div>
                  <dt className="text-muted">{a.type === "CMA" ? "월 이자(세전)" : "올해 납입"}</dt>
                  <dd className="num mt-0.5 text-sm">{a.type === "CMA" ? manwon((a.cash * a.cashRate) / 100 / 12) : manwon(a.yearContribution)}</dd>
                </div>
              </dl>
              {a.type === "IRP" && s.value > 0 && (
                <div className="mt-3">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-fg-2">위험자산 비중 (한도 70%)</span>
                    <span className={`num ${irpOver ? "text-up" : "text-fg"}`}>{pct(s.riskyShare * 100, 0)}</span>
                  </div>
                  <div className="relative mt-1">
                    <Progress value={s.riskyShare} height={6} color={irpOver ? "var(--up)" : "var(--accent)"} label="IRP 위험자산 비중" />
                    <span className="absolute top-0 h-1.5 w-0.5 bg-fg" style={{ left: "70%" }} aria-hidden />
                  </div>
                  {irpOver && <p className="mt-1 text-[11px] text-up">⚠ 위험자산이 70%를 넘었어요. 안전자산(채권·TDF 등) 비중을 늘려야 해요.</p>}
                </div>
              )}
            </section>
          );
        })}
        {visibleAccounts.length === 0 && (
          <div className="card sm:col-span-2 xl:col-span-3">
            <EmptyState
              title={filter === "전체" ? "등록된 투자 계좌가 없어요" : `${filter} 계좌가 없어요`}
              desc="IRP · ISA · 연금저축 · CMA · 일반 위탁계좌를 추가하고 보유 종목을 등록하세요."
              href="/record#investing"
              cta="계좌 등록하기"
            />
          </div>
        )}
      </div>

      {/* 세제 혜택 한도 */}
      {(filter === "전체" || filter === "IRP" || filter === "연금저축" || filter === "ISA") && (tax.hasPension || tax.hasIsa) && (
        <Card title="올해 세제 혜택 한도" action={<span className="text-xs text-muted">{new Date().getFullYear()}년 납입 기준</span>}>
          <div className="grid gap-5 md:grid-cols-3">
            {tax.hasPension && (
              <>
                <LimitBar
                  label="연금저축 세액공제"
                  value={tax.pension}
                  limit={TAX_LIMITS.pensionDeduction}
                  note={tax.pension >= TAX_LIMITS.pensionDeduction ? "한도 채움 ✓" : `${manwon(TAX_LIMITS.pensionDeduction - tax.pension)} 더 넣으면 한도`}
                />
                <LimitBar
                  label="연금저축 + IRP 합산 공제"
                  value={Math.min(tax.pension, TAX_LIMITS.pensionDeduction) + tax.irp}
                  limit={TAX_LIMITS.pensionIrpDeduction}
                  note={`예상 환급 약 ${manwon(tax.expectedRefund)} (공제율 ${(tax.creditRate * 100).toFixed(1)}%)`}
                />
              </>
            )}
            {tax.hasIsa && (
              <LimitBar label="ISA 연 납입 한도" value={tax.isa} limit={TAX_LIMITS.isaAnnualCap} note={`남은 한도 ${manwon(Math.max(0, TAX_LIMITS.isaAnnualCap - tax.isa))}`} />
            )}
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-muted">
            공제율은 연 소득(집 시뮬레이터의 연 소득) 5,500만 이하 16.5%, 초과 13.2%로 계산해요. 한도는 2026년 일반 기준이며 세법 개정·소득 요건에 따라 달라질 수 있어요.
          </p>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <Card title="자산군 비중" className="lg:col-span-2">
          <Donut size={160} centerLabel="평가액" data={[...byClass, ...(cash > 0 ? [{ key: "cash", label: "현금성 (예수금·CMA)", value: cash, color: CASH_COLOR }] : [])]} />
          <p className="mt-4 text-xs text-muted">성장: 지수·개별 성장주 / 배당: 배당성장 ETF / 안전: 채권·단기채</p>
        </Card>

        <Card title="종목별 비중" className="lg:col-span-3" action={<span className="text-xs text-muted">막대 색 = 자산군</span>}>
          {rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">보유 종목이 없어요{filter === "CMA" ? " (CMA는 잔액만 관리해요)" : ""}.</p>
          ) : (
            <ul className="space-y-2.5">
              {rows.map((r) => {
                const w = value > 0 ? r.value / value : 0;
                return (
                  <li key={r.id} className="grid grid-cols-[minmax(0,8.5rem)_1fr_auto] items-center gap-3 text-sm" title={`${r.name} · ${ASSET_CLASS_LABEL[r.assetClass]}`}>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5">
                        <span className="truncate font-semibold">{r.market === "US" ? r.ticker : r.name}</span>
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted">
                        {r.account && <AccountBadge type={r.account.type} />}
                        <span className="truncate">{r.market === "US" ? r.name : r.ticker}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-2.5 flex-1 rounded-full bg-white/[0.06]">
                        <div className="h-full rounded-full" style={{ width: `${(w / maxWeight) * 100}%`, background: CLASS_COLOR[r.assetClass] }} />
                      </div>
                      <span className="num w-12 text-right">{pct(w * 100)}</span>
                    </div>
                    <div className="w-24 text-right">
                      <p className="num">{manwon(r.value)}</p>
                      <Delta value={r.pnl} className="text-xs">
                        {signedPct(r.ret)}
                      </Delta>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-3 border-t border-line pt-3 text-xs text-fg-2">
            {(Object.keys(CLASS_COLOR) as AssetClass[]).map((c) => (
              <span key={c} className="flex items-center gap-1.5">
                <Dot color={CLASS_COLOR[c]} />
                {ASSET_CLASS_LABEL[c]}
              </span>
            ))}
          </div>
        </Card>
      </div>

      {filter === "전체" && (
        <div className="grid gap-4 lg:grid-cols-5">
          <Card title="평가액 vs 원금 추이" className="lg:col-span-3">
            <InvestTrendChart data={series} />
          </Card>

          <Card title="환율 효과 (달러 자산)" className="lg:col-span-2" action={<span className="text-xs text-muted">{fx.live ? "실시간 환율" : "기록 환율"}</span>}>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-white/[0.05] p-3">
                <p className="label">현재 환율</p>
                <p className="num mt-1 text-lg">{fx.rate.toFixed(1)}</p>
              </div>
              <div className="rounded-lg bg-white/[0.05] p-3">
                <p className="label">평균 매입 환율</p>
                <p className="num mt-1 text-lg">{p.investing.avgBuyRate ? p.investing.avgBuyRate.toFixed(1) : "미입력"}</p>
              </div>
            </div>
            <dl className="mt-4 space-y-2.5 text-sm">
              <Row label="달러 기준 수익률" hint={`${usd(all.fx.usdCost)} → ${usd(all.fx.usdValue)}`}>
                <Delta value={all.fx.usdRet}>{signedPct(all.fx.usdRet)}</Delta>
              </Row>
              <Row label="환율 변동">
                <Delta value={all.fx.fxRet}>{signedPct(all.fx.fxRet)}</Delta>
              </Row>
              <Row label="원화 환산 수익률" strong>
                <Delta value={all.fx.krwRet}>{signedPct(all.fx.krwRet)}</Delta>
              </Row>
            </dl>
            <p className="mt-4 rounded-lg border border-line p-3 text-xs leading-relaxed text-fg-2">
              달러 자산 {manwon(all.fx.krwValue)} 중 <b className="text-fg">{manwon(Math.abs(all.fx.fxGain))}</b>은(는) 환율 {all.fx.fxGain >= 0 ? "상승" : "하락"}으로 생긴{" "}
              {all.fx.fxGain >= 0 ? "이익" : "손실"}이에요. 환율 10원 변동 시 약 {manwon(all.fx.usdValue * 10)} 차이.
            </p>
          </Card>
        </div>
      )}

      <Card title="월 적립 현황" action={<span className="num text-sm">월 {manwon(monthly)}</span>}>
        {rows.filter((r) => r.monthlyContribution > 0).length === 0 ? (
          <p className="text-sm text-muted">월 적립 중인 종목이 없어요.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {rows
              .filter((r) => r.monthlyContribution > 0)
              .map((r) => (
                <li key={r.id} className="flex items-center gap-2.5 rounded-lg bg-white/[0.05] px-3 py-2.5 text-sm">
                  <Dot color={CLASS_COLOR[r.assetClass]} />
                  {r.account && <AccountBadge type={r.account.type} />}
                  <span className="truncate font-medium">{r.market === "US" ? r.ticker : r.name}</span>
                  <span className="num ml-auto">{manwon(r.monthlyContribution)}</span>
                  <span className="w-9 text-right text-xs text-muted">{pct((r.monthlyContribution / monthly) * 100, 0)}</span>
                </li>
              ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function LimitBar({ label, value, limit, note }: { label: string; value: number; limit: number; note: string }) {
  const ratio = limit ? value / limit : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold">{label}</span>
        <span className="num text-xs text-fg-2">
          {manwon(value)} / {manwon(limit)}
        </span>
      </div>
      <div className="mt-2">
        <Progress value={ratio} height={8} label={label} />
      </div>
      <p className="mt-1.5 flex justify-between text-[11px] text-muted">
        <span>{note}</span>
        <span className="num">{pct(Math.min(ratio, 1) * 100, 0)}</span>
      </p>
    </div>
  );
}

function Row({ label, hint, strong, children }: { label: string; hint?: string; strong?: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex items-center justify-between gap-3 ${strong ? "border-t border-line pt-2.5" : ""}`}>
      <dt className={strong ? "font-semibold" : "text-fg-2"}>
        {label}
        {hint && <span className="ml-1.5 text-xs text-muted">{hint}</span>}
      </dt>
      <dd className={strong ? "text-base" : ""}>{children}</dd>
    </div>
  );
}
