"use client";

import Link from "next/link";
import { usePortfolio } from "@/lib/store";
import {
  buildAlerts,
  accountSummaries,
  emergencyStatus,
  isEmptyPortfolio,
  homeSeed,
  installmentStatus,
  investingSummary,
  monthlyFlow,
  savingsTotal,
  simulateLoan,
  trendSeries,
} from "@/lib/calc";
import { manwon, pct, signedPct } from "@/lib/format";
import { TotalTrendChart } from "@/components/charts/TrendChart";
import { Donut } from "@/components/charts/Donut";
import { ColumnChart, type BarDatum } from "@/components/charts/Bars";
import { Card, Delta, Dot, Ring } from "@/components/ui";
import { LevelDot } from "@/components/AppShell";
import { AccountBadge } from "@/components/AccountBadge";
import { Welcome } from "@/components/Welcome";
import { EmptyState } from "@/components/EmptyState";
import { PriceFreshness } from "@/components/PriceFreshness";
import { IconChart, IconDollar, IconDownload, IconEdit, IconHouse, IconPiggy } from "@/components/icons";
import type { AssetClass } from "@/lib/types";

const CLASS_COLOR: Record<AssetClass, string> = { growth: "var(--c-growth)", dividend: "var(--c-dividend)", safe: "var(--c-safe)" };
const CLASS_LABEL: Record<AssetClass, string> = { growth: "성장", dividend: "배당", safe: "안전" };

export default function Dashboard() {
  const { portfolio: p, fx } = usePortfolio();
  if (isEmptyPortfolio(p)) return <Welcome />;
  return <DashboardBody />;
}

function DashboardBody() {
  const { portfolio: p, fx } = usePortfolio();
  const savings = savingsTotal(p);
  const inv = investingSummary(p, fx.rate);
  const total = savings + inv.value;
  const series = trendSeries(p, fx.rate);
  const prev = series.length > 1 ? series[series.length - 2] : null;
  const flow = monthlyFlow(p);
  const em = emergencyStatus(p);
  const seed = homeSeed(p);
  const sim = simulateLoan({ type: p.home.type, price: p.home.targetPrice, seed: seed.total, monthlySaving: seed.monthly, ...p.home.loan });
  const homeReady = p.home.targetPrice ? Math.min(1, (seed.total + sim.loan) / p.home.targetPrice) : 0;
  const alerts = buildAlerts(p);

  const cls = Object.fromEntries(inv.byClass.map((c) => [c.key, c.value])) as Record<AssetClass, number>;

  // 목표 달성률 리스트
  const goals = [
    { label: `비상금 ${p.savings.emergency.targetMonths}개월치`, value: em.ratio, note: `${em.months.toFixed(1)}개월` },
    ...p.savings.installments.map((i) => {
      const s = installmentStatus(i);
      return { label: `${i.name} 만기`, value: s.progress, note: s.dDay > 0 ? `D-${s.dDay}` : "만기" };
    }),
    { label: "청약 120회", value: Math.min(1, p.savings.subscription.paidCount / 120), note: `${p.savings.subscription.paidCount}회` },
    { label: `내 집 마련 (${p.home.type})`, value: homeReady, note: pct(homeReady * 100, 0) },
  ];

  // 월 적립 구성 (막대 색 = 엔티티)
  const contributions: BarDatum[] = [
    ...p.savings.installments.map((i) => ({ key: i.id, label: i.name.slice(0, 2), full: i.name, value: i.monthly, color: "var(--c-savings)", group: "저축" })),
    { key: "sub", label: "청약", full: p.savings.subscription.name, value: p.savings.subscription.monthly, color: "var(--c-savings)", group: "저축" },
    ...p.investing.holdings
      .filter((h) => h.monthlyContribution > 0)
      .map((h) => ({
        key: h.id,
        label: h.market === "US" ? h.ticker : h.name.replace(/^(TIGER|KODEX|KOSEF|ACE|SOL|RISE) /, "").slice(0, 5),
        full: h.name,
        value: h.monthlyContribution,
        color: CLASS_COLOR[h.assetClass],
        group: `${CLASS_LABEL[h.assetClass]} 투자`,
      })),
  ];

  // 계좌별 자산 구성 (자산군 + 현금성 스택)
  type Part = { c: AssetClass | "cash"; v: number };
  const accountRows = accountSummaries(p, fx.rate)
    .filter((a) => a.value > 0)
    .map((a) => ({
      key: a.account.id,
      type: a.account.type,
      label: a.account.name,
      sum: a.value,
      parts: [
        ...(["growth", "dividend", "safe"] as AssetClass[]).map((c) => ({ c, v: a.rows.filter((r) => r.assetClass === c).reduce((s, r) => s + r.value, 0) })),
        { c: "cash", v: a.cash },
      ] as Part[],
    }));
  const PART_COLOR = { ...CLASS_COLOR, cash: "var(--c-savings)" };
  const PART_LABEL = { ...CLASS_LABEL, cash: "현금" };

  const hist = [...series].reverse().slice(0, 5);

  return (
    <div className="grid gap-4 xl:grid-cols-12">
      {/* ───────── 왼쪽 ───────── */}
      <div className="min-w-0 space-y-4 xl:col-span-7">
        {/* 히어로 */}
        <section className="rounded-2xl bg-gradient-to-r from-accent/70 via-violet/40 to-[#ff7ad9]/40 p-[1.5px] shadow-[0_0_50px_-14px_var(--accent)]">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-[15px] bg-gradient-to-r from-[#0c1a3d]/90 via-[#0d1033]/90 to-[#1b1142]/90 px-5 py-5 backdrop-blur-xl sm:px-7">
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-bold sm:text-xl">이번 달 총자산</p>
              <p className="mt-1 text-xs text-fg-2">
                지난 기록 대비{" "}
                {prev ? <Delta value={total - prev.total}>{manwon(Math.abs(total - prev.total))}</Delta> : <span>첫 기록</span>}
              </p>
            </div>
            <p className="glow-text num text-neon-cyan">
              <span className="text-4xl font-black sm:text-5xl">{Math.round(total / 1e4).toLocaleString("ko-KR")}</span>
              <span className="ml-1 text-lg font-bold">만원</span>
            </p>
            <div className="hidden h-12 w-px bg-white/15 sm:block" aria-hidden />
            <div className="flex items-center gap-4">
              <div>
                <p className="text-[11px] text-fg-2">USD/KRW · {fx.live ? "실시간" : "기록값"}</p>
                <p className="num mt-0.5 flex items-center gap-1.5 text-xl">
                  {fx.rate.toLocaleString("ko-KR", { maximumFractionDigits: 1 })}
                  <IconDollar className="size-6 text-fg-2" />
                </p>
              </div>
              <Ring value={flow.savingRate / 100} size={58} stroke={6} color="var(--neon-cyan)">
                <span className="num text-xs">{pct(flow.savingRate, 0)}</span>
              </Ring>
            </div>
          </div>
        </section>

        <PriceFreshness className="-mt-1" />

        {/* KPI 3종 */}
        <div className="grid gap-3 sm:grid-cols-3">
          <KpiTile label="저축 총액" value={manwon(savings, { unit: false })} unit="원" color="var(--neon-cyan)" href="/savings" />
          <KpiTile label="투자 수익률" value={signedPct(inv.ret)} color="var(--neon-pink)" href="/investing" sub={`평가 ${manwon(inv.value)}`} />
          <KpiTile label="내 집 준비율" value={pct(homeReady * 100, 0)} color="var(--neon-amber)" href="/home" sub={`목표 ${manwon(p.home.targetPrice)}`} />
        </div>

        <div className="grid gap-4 md:grid-cols-5">
          <Card title="자산 추이" className="md:col-span-3">
            <TotalTrendChart data={series} height={230} />
          </Card>
          <Card title="목표 달성률" className="md:col-span-2">
            <ul className="space-y-3.5">
              {goals.map((g) => (
                <li key={g.label}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-semibold">{g.label}</span>
                    <span className="num shrink-0 text-fg-2">{g.note}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(0, Math.min(1, g.value)) * 100}%`,
                        background: "linear-gradient(90deg, var(--neon-pink), var(--neon-amber))",
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <Card title="최근 기록" action={<Link href="/record" className="text-xs font-semibold text-accent">전체 보기</Link>} className="overflow-hidden">
          <div className="-mx-4 overflow-x-auto sm:-mx-5">
            <table className="table-admin min-w-[560px]">
              <thead>
                <tr>
                  <th>월</th>
                  <th>저축</th>
                  <th>투자</th>
                  <th>합계</th>
                  <th>증감</th>
                  <th>상세</th>
                </tr>
              </thead>
              <tbody>
                {hist.map((h, i) => {
                  const before = hist[i + 1];
                  const d = before ? h.total - before.total : 0;
                  return (
                    <tr key={h.month}>
                      <td className="num font-bold text-neon-cyan">
                        {h.month}
                        {h.live && <span className="ml-1 text-[10px] font-medium text-muted">현재</span>}
                      </td>
                      <td className="num">{manwon(h.savings)}</td>
                      <td className="num">{manwon(h.investing)}</td>
                      <td className="num">{manwon(h.total)}</td>
                      <td>{before ? <Delta value={d}>{manwon(Math.abs(d))}</Delta> : <span className="text-muted">-</span>}</td>
                      <td>
                        <Link href="/record" className="btn-view">
                          VIEW
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* ───────── 오른쪽 ───────── */}
      <div className="min-w-0 space-y-4 xl:col-span-5">
        <div className="card card-pad">
          <div className="grid grid-cols-5 gap-2 sm:gap-3">
            <QuickBtn href="/savings" label="저축" icon={<IconPiggy className="size-5" />} filled />
            <QuickBtn href="/investing" label="투자" icon={<IconChart className="size-5" />} />
            <QuickBtn href="/home" label="내 집" icon={<IconHouse className="size-5" />} filled />
            <QuickBtn href="/record" label="기록" icon={<IconEdit className="size-5" />} />
            <QuickBtn href="/record#data" label="내보내기" icon={<IconDownload className="size-5" />} />
          </div>
          <div className="mt-4 flex flex-wrap justify-end gap-3 border-t border-line pt-3 text-[11px] text-fg-2">
            {[
              ["저축", "var(--c-savings)"],
              ["성장", "var(--c-growth)"],
              ["배당", "var(--c-dividend)"],
              ["안전", "var(--c-safe)"],
            ].map(([l, c]) => (
              <span key={l} className="flex items-center gap-1.5">
                <Dot color={c} />
                {l}
              </span>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card title="월 적립 분석">
            {contributions.some((c) => c.value > 0) ? (
              <ColumnChart data={contributions.filter((c) => c.value > 0)} height={170} />
            ) : (
              <EmptyState compact title="월 적립 내역이 없어요" href="/record" cta="적금·적립 입력 →" />
            )}
          </Card>
          <Card title="종목 비중">
            {inv.rows.length === 0 || inv.value === 0 ? (
              <EmptyState compact title="등록된 종목이 없어요" href="/record#investing" cta="종목 등록 →" />
            ) : (
            <ul className="space-y-2.5">
              {inv.rows.slice(0, 6).map((r) => {
                const w = r.value / inv.value;
                return (
                  <li key={r.id} title={`${r.name} ${manwon(r.value)}`}>
                    <div className="flex justify-between text-[11px]">
                      <span className="truncate font-semibold">{r.market === "US" ? r.ticker : r.name}</span>
                      <span className="num text-fg-2">{pct(w * 100)}</span>
                    </div>
                    <div className="mt-1 h-2.5 rounded-sm bg-white/[0.06]">
                      <div className="h-full rounded-sm" style={{ width: `${(w / (inv.rows[0].value / inv.value)) * 100}%`, background: CLASS_COLOR[r.assetClass] }} />
                    </div>
                  </li>
                );
              })}
            </ul>
            )}
          </Card>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card title="자산 배분">
            <Donut
              size={150}
              centerLabel="Total"
              data={[
                { key: "savings", label: "저축", value: savings + inv.cash, color: "var(--c-savings)" },
                { key: "growth", label: "성장", value: cls.growth, color: "var(--c-growth)" },
                { key: "dividend", label: "배당", value: cls.dividend, color: "var(--c-dividend)" },
                { key: "safe", label: "안전", value: cls.safe, color: "var(--c-safe)" },
              ]}
            />
          </Card>
          <Card title="계좌별 자산 구성" action={<Link href="/investing" className="text-xs font-semibold text-accent">상세</Link>}>
            {accountRows.length === 0 && <EmptyState compact title="투자 계좌가 없어요" href="/record#investing" cta="계좌 추가 →" />}
            <ul className="space-y-3.5">
              {accountRows.map((row) => (
                <li key={row.key}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <AccountBadge type={row.type} />
                      <span className="truncate font-semibold">{row.label}</span>
                    </span>
                    <span className="num shrink-0 text-fg-2">{manwon(row.sum)}</span>
                  </div>
                  <div className="mt-1.5 flex h-2.5 gap-[2px] overflow-hidden rounded-sm">
                    {row.parts
                      .filter((x) => x.v > 0)
                      .map((x) => (
                        <div
                          key={x.c}
                          title={`${PART_LABEL[x.c]} ${manwon(x.v)} (${pct((x.v / row.sum) * 100, 0)})`}
                          style={{ width: `${(x.v / row.sum) * 100}%`, background: PART_COLOR[x.c] }}
                        />
                      ))}
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[10.5px] text-muted">막대 색 = 자산군 (파랑 = 예수금·CMA 현금)</p>
          </Card>
        </div>

        <section className="rounded-2xl bg-gradient-to-br from-neon-amber/60 via-violet/20 to-transparent p-[1.5px]">
          <div className="rounded-[15px] bg-surface-solid/85 p-4 backdrop-blur-xl sm:p-5">
            <h2 className="card-title mb-3 flex items-center gap-2">
              <span className="h-3.5 w-1 rounded-full bg-neon-amber shadow-[0_0_8px_var(--neon-amber)]" aria-hidden />
              다가오는 일정 · 알림
            </h2>
            <div className="-mx-4 overflow-x-auto sm:-mx-5">
              <table className="table-admin min-w-[460px]">
                <thead>
                  <tr>
                    <th className="text-left!">항목</th>
                    <th>유형</th>
                    <th>남은 기간</th>
                    <th>진행률</th>
                    <th>중요도</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-xs text-muted">
                        다가오는 일정이 없어요
                      </td>
                    </tr>
                  )}
                  {alerts.slice(0, 6).map((a) => (
                    <tr key={a.id}>
                      <td className="max-w-44 truncate text-left! font-semibold text-neon-cyan">
                        <Link href={a.href} className="hover:underline">
                          {a.title}
                        </Link>
                      </td>
                      <td className="text-xs text-fg-2">{a.kind}</td>
                      <td className="num text-xs">{a.remain}</td>
                      <td className="num text-xs">{a.progress === null ? "-" : pct(a.progress * 100, 0)}</td>
                      <td>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                          <LevelDot level={a.level} />
                          {a.level}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function KpiTile({ label, value, unit, color, href, sub }: { label: string; value: string; unit?: string; color: string; href: string; sub?: string }) {
  return (
    <Link
      href={href}
      className="card group relative flex min-w-0 flex-col justify-between gap-2 overflow-hidden px-5 py-4 transition hover:border-white/20"
      style={{ backgroundImage: `linear-gradient(110deg, color-mix(in oklab, ${color} 16%, transparent), transparent 70%)` }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-bold whitespace-nowrap">{label}</p>
        {sub && <p className="truncate text-[11px] text-fg-2">{sub}</p>}
      </div>
      <p className="glow-text num text-right whitespace-nowrap" style={{ color }}>
        <span className="text-[30px] font-black leading-none">{value}</span>
        {unit && <span className="ml-0.5 text-sm font-bold">{unit}</span>}
      </p>
    </Link>
  );
}

function QuickBtn({ href, label, icon, filled }: { href: string; label: string; icon: React.ReactNode; filled?: boolean }) {
  return (
    <Link href={href} className="group flex flex-col items-center gap-1.5" aria-label={label}>
      <span
        className={`grid h-10 w-full max-w-16 place-items-center rounded-full sm:h-11 transition group-hover:scale-105 ${
          filled
            ? "bg-gradient-to-r from-violet to-neon-pink text-white shadow-[0_0_18px_-4px_var(--neon-pink)]"
            : "border-2 border-violet/70 text-violet"
        }`}
      >
        {icon}
      </span>
      <span className="text-[11px] text-fg-2">{label}</span>
    </Link>
  );
}
