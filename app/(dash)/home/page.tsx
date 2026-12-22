"use client";

import { useMemo, useState } from "react";
import { usePortfolio } from "@/lib/store";
import { currentMonth, homeSeed, monthsBetween, simulateLoan } from "@/lib/calc";
import { manwon, pct, ymLong } from "@/lib/format";
import { Card, Dot } from "@/components/ui";
import type { HomeType, Portfolio } from "@/lib/types";

const TYPE_DEFAULTS: Record<HomeType, { ltv: number; years: number; cap: number; rate: number }> = {
  전세: { ltv: 80, years: 2, cap: 200_000_000, rate: 3.8 },
  매매: { ltv: 70, years: 30, cap: 0, rate: 4.2 },
};

type Sim = {
  type: HomeType;
  price: number;
  seed: number;
  monthlySaving: number;
  rate: number;
  years: number;
  annualIncome: number;
  existingAnnualDebtPayment: number;
  ltv: number;
  dsr: number;
  cap: number;
};

function fromPlan(p: Portfolio, seed: { total: number; monthly: number }): Sim {
  // 목표·소득이 아직 없으면 시뮬레이터 시작값으로 3억 / 연 4,000만을 사용
  return {
    type: p.home.type,
    price: p.home.targetPrice || 300_000_000,
    seed: seed.total,
    monthlySaving: seed.monthly,
    ...p.home.loan,
    annualIncome: p.home.loan.annualIncome || 40_000_000,
  };
}

export default function HomePage() {
  const { portfolio: p, update } = usePortfolio();
  const seed = homeSeed(p);
  const [sim, setSim] = useState<Sim>(() => fromPlan(p, seed));
  const [saved, setSaved] = useState(false);
  const r = useMemo(() => simulateLoan(sim), [sim]);
  const set = <K extends keyof Sim>(k: K, v: Sim[K]) => setSim((s) => ({ ...s, [k]: v }));

  const targetGapMonths = r.readyMonth && p.home.targetDate ? monthsBetween(r.readyMonth, p.home.targetDate) : null;
  const onTrack = targetGapMonths !== null && targetGapMonths >= 0;

  const saveToPlan = () => {
    update((cur) => ({
      ...cur,
      home: {
        ...cur.home,
        type: sim.type,
        targetPrice: sim.price,
        loan: {
          rate: sim.rate,
          years: sim.years,
          annualIncome: sim.annualIncome,
          existingAnnualDebtPayment: sim.existingAnnualDebtPayment,
          ltv: sim.ltv,
          dsr: sim.dsr,
          cap: sim.cap,
        },
      },
    }));
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const segs = [
    { key: "seed", label: "보유 시드", value: Math.min(sim.seed, sim.price), color: "var(--c-savings)" },
    { key: "loan", label: `대출 (${r.binding === "필요 금액" ? "필요액 전부" : r.binding === "상품 한도" ? "상품 한도" : `${r.binding} 한도`})`, value: r.loan, color: "var(--c-dividend)" },
  ];

  return (
    <div className="space-y-4">
      {/* 목표 */}
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="label">목표 주거</p>
            {p.home.targetPrice > 0 ? (
              <>
                <p className="mt-1 text-lg font-semibold">
                  {p.home.region || "지역 미정"} · {p.home.type}
                </p>
                <p className="num mt-0.5 text-2xl">{manwon(p.home.targetPrice)}</p>
              </>
            ) : (
              <>
                <p className="mt-1 text-lg font-semibold">아직 목표가 없어요</p>
                <p className="mt-0.5 text-xs text-fg-2">아래 시뮬레이터로 금액을 정하고 &lsquo;내 계획으로 저장&rsquo;을 누르세요.</p>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-end gap-2 text-sm">
            <label className="block">
              <span className="label">목표 지역·형태</span>
              <input
                className="input mt-1 w-44"
                placeholder="예) 서울 마포구 투룸"
                value={p.home.region}
                onChange={(e) => update((cur) => ({ ...cur, home: { ...cur.home, region: e.target.value } }))}
              />
            </label>
            <label className="block">
              <span className="label">목표 시점{p.home.targetDate ? ` · ${monthsBetween(currentMonth(), p.home.targetDate)}개월 남음` : ""}</span>
              <input
                type="month"
                className="input mt-1 w-40"
                value={p.home.targetDate}
                onChange={(e) => update((cur) => ({ ...cur, home: { ...cur.home, targetDate: e.target.value } }))}
              />
            </label>
          </div>
        </div>

        <div className="mt-5 flex h-10 w-full gap-[2px] overflow-hidden rounded-lg" role="img" aria-label="목표 금액 구성: 시드, 대출, 부족분">
          {segs.map((s) =>
            s.value > 0 ? (
              <div
                key={s.key}
                className="flex h-full items-center overflow-hidden px-2 text-xs font-semibold whitespace-nowrap text-white first:rounded-l-lg"
                style={{ width: `${sim.price ? (s.value / sim.price) * 100 : 0}%`, background: s.color }}
                title={`${s.label} ${manwon(s.value)}`}
              >
                {s.value / sim.price > 0.14 && pct((s.value / sim.price) * 100, 0)}
              </div>
            ) : null
          )}
          {r.gap > 0 && <div className="hatch h-full flex-1 rounded-r-lg" title={`부족분 ${manwon(r.gap)}`} />}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
          {segs.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <Dot color={s.color} />
              <span className="text-fg-2">{s.label}</span>
              <span className="num">{manwon(s.value)}</span>
            </li>
          ))}
          <li className="flex items-center gap-2">
            <span className="hatch inline-block size-2.5 rounded-[3px] border border-line" aria-hidden />
            <span className="text-fg-2">부족분</span>
            <span className="num">{manwon(r.gap)}</span>
          </li>
        </ul>
        <p className="mt-2 text-xs text-muted">아래 시뮬레이터 조건 기준 · 목표 금액 {manwon(sim.price)}</p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* 시뮬레이터 */}
        <Card
          title="대출 시뮬레이터"
          className="lg:col-span-3"
          action={
            <div className="flex rounded-xl bg-surface-2 p-1 text-sm" role="radiogroup" aria-label="주거 형태">
              {(["전세", "매매"] as HomeType[]).map((t) => (
                <button
                  key={t}
                  role="radio"
                  aria-checked={sim.type === t}
                  onClick={() => setSim((s) => ({ ...s, type: t, ...TYPE_DEFAULTS[t] }))}
                  className={`rounded-lg px-3 py-1 font-semibold transition ${sim.type === t ? "bg-surface text-fg shadow-sm" : "text-muted"}`}
                >
                  {t}
                </button>
              ))}
            </div>
          }
        >
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Slider label="목표 금액" value={sim.price} min={50_000_000} max={1_500_000_000} step={5_000_000} format={manwon} onChange={(v) => set("price", v)} />
            <Slider label="보유 시드" value={sim.seed} min={0} max={500_000_000} step={1_000_000} format={manwon} onChange={(v) => set("seed", v)} />
            <Slider label="월 시드 적립" value={sim.monthlySaving} min={0} max={5_000_000} step={50_000} format={manwon} onChange={(v) => set("monthlySaving", v)} />
            <Slider label="대출 금리" value={sim.rate} min={1} max={8} step={0.1} format={(v) => `연 ${v.toFixed(1)}%`} onChange={(v) => set("rate", v)} />
            <Slider label="연 소득 (세전)" value={sim.annualIncome} min={20_000_000} max={200_000_000} step={1_000_000} format={manwon} onChange={(v) => set("annualIncome", v)} />
            <Slider label="LTV" value={sim.ltv} min={0} max={90} step={5} format={(v) => `${v}%`} onChange={(v) => set("ltv", v)} />
            {sim.type === "매매" ? (
              <>
                <Slider label="DSR 한도" value={sim.dsr} min={20} max={60} step={5} format={(v) => `${v}%`} onChange={(v) => set("dsr", v)} />
                <Slider label="상환 기간" value={sim.years} min={10} max={50} step={5} format={(v) => `${v}년`} onChange={(v) => set("years", v)} />
              </>
            ) : (
              <Slider
                label="상품 한도 (버팀목 등)"
                value={sim.cap}
                min={0}
                max={500_000_000}
                step={10_000_000}
                format={(v) => (v ? manwon(v) : "제한 없음")}
                onChange={(v) => set("cap", v)}
              />
            )}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button className="btn-primary" onClick={saveToPlan}>
              {saved ? "저장됨 ✓" : "이 조건을 내 계획으로 저장"}
            </button>
            <button className="btn" onClick={() => setSim(fromPlan(p, seed))}>
              계획값으로 되돌리기
            </button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            단순화한 추정이에요. 전세대출은 이자만 납부·DSR 미적용, 매매는 원리금균등 상환·DSR 적용으로 계산합니다. 실제 한도는 상품·지역·규제(스트레스 DSR 등)에 따라
            달라져요.
          </p>
        </Card>

        {/* 결과 */}
        <Card title="시뮬레이션 결과" className="lg:col-span-2">
          <dl className="space-y-3 text-sm">
            <Res label="필요 자금 (목표 − 시드)" value={manwon(r.need)} />
            <Res label="LTV 한도" value={manwon(r.ltvLimit)} />
            {sim.type === "매매" && <Res label="DSR 한도" value={Number.isFinite(r.dsrLimit) ? manwon(r.dsrLimit) : "-"} />}
            {sim.cap > 0 && sim.type === "전세" && <Res label="상품 한도" value={manwon(sim.cap)} />}
            <Res label="예상 대출 가능액" value={manwon(r.loan)} strong hint={r.binding !== "필요 금액" ? `${r.binding}에서 막힘` : "필요액 전부 가능"} />
            <Res
              label={sim.type === "전세" ? "월 이자" : "월 원리금"}
              value={manwon(r.monthlyPayment)}
              hint={`연소득의 ${pct(r.paymentToIncome, 0)}`}
            />
            {sim.type === "매매" && <Res label="DSR 사용률" value={pct(r.dsrUsed, 0)} />}
          </dl>

          <div className={`mt-5 rounded-xl p-4 ${r.gap === 0 ? "bg-surface-2" : "border border-line"}`}>
            {r.gap === 0 ? (
              <p className="font-semibold">✓ 지금 조건으로 목표 금액 마련 가능</p>
            ) : (
              <>
                <p className="label">부족분</p>
                <p className="num mt-0.5 text-2xl">{manwon(r.gap)}</p>
                <p className="mt-2 text-sm text-fg-2">
                  {r.readyMonth ? (
                    <>
                      월 {manwon(sim.monthlySaving)}씩 모으면 <b className="text-fg">{r.monthsToGap}개월 뒤 · {ymLong(r.readyMonth)}</b>
                    </>
                  ) : (
                    "월 시드 적립을 입력하면 준비 시점을 계산해요"
                  )}
                </p>
                {r.readyMonth && (
                  <p className="mt-1 text-xs">
                    {!p.home.targetDate ? (
                      <span className="text-muted">목표 시점을 정하면 일정 대비 여유를 알려드려요</span>
                    ) : onTrack ? (
                      <span className="text-fg-2">✓ 목표 시점({ymLong(p.home.targetDate)})보다 {targetGapMonths}개월 여유</span>
                    ) : (
                      <span className="text-up">⚠ 목표 시점보다 {Math.abs(targetGapMonths ?? 0)}개월 늦어요</span>
                    )}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="mt-5">
            <p className="label mb-2">주거 시드 구성 (자동 집계)</p>
            {seed.sources.length === 0 && <p className="text-xs text-muted">월간 기록 &gt; 집 계획에서 주거 시드로 셀 계좌를 고르세요.</p>}
            <ul className="space-y-1.5 text-sm">
              {seed.sources.map((s) => (
                <li key={s.name} className="flex justify-between gap-2">
                  <span className="text-fg-2">{s.name}</span>
                  <span className="num">{manwon(s.balance)}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <Timeline />
    </div>
  );
}

function Slider({ label, value, min, max, step, format, onChange }: { label: string; value: number; min: number; max: number; step: number; format: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-fg-2">{label}</span>
        <span className="num">{format(value)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={Math.min(max, Math.max(min, value))} onChange={(e) => onChange(Number(e.target.value))} className="mt-2" />
    </label>
  );
}

function Res({ label, value, hint, strong }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div className={`flex items-start justify-between gap-3 ${strong ? "border-t border-line pt-3" : ""}`}>
      <dt className={strong ? "font-semibold" : "text-fg-2"}>{label}</dt>
      <dd className="text-right">
        <span className={`num ${strong ? "text-lg" : ""}`}>{value}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </dd>
    </div>
  );
}

function Timeline() {
  const { portfolio: p, update } = usePortfolio();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(currentMonth());
  const items = [...p.home.timeline].sort((a, b) => a.date.localeCompare(b.date));
  const now = currentMonth();
  const done = items.filter((i) => i.done).length;
  const nowIndex = items.findIndex((i) => i.date > now);

  const setTimeline = (fn: (t: typeof items) => typeof items) => update((cur) => ({ ...cur, home: { ...cur.home, timeline: fn(cur.home.timeline) } }));

  return (
    <Card title="이사 · 독립 · 매매 타임라인" action={<span className="num text-sm text-muted">{done}/{items.length} 완료</span>}>
      {items.length === 0 && <p className="mb-2 text-sm text-muted">아직 일정이 없어요. 아래에서 이사·독립 계획을 추가해보세요.</p>}
      <ol className="relative ml-2 border-l-2 border-line">
        {items.map((it, idx) => (
          <li key={it.id}>
            {idx === nowIndex && (
              <div className="relative -ml-[7px] flex items-center gap-2 py-2 text-xs font-semibold text-fg">
                <span className="size-3 rounded-full border-2 border-surface bg-fg" aria-hidden />
                오늘 · {ymLong(now)}
              </div>
            )}
            <div className="group relative flex items-center gap-3 py-2 pl-5">
              <input
                type="checkbox"
                checked={it.done}
                onChange={() => setTimeline((t) => t.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)))}
                className="absolute -left-[9px] size-4 cursor-pointer accent-[var(--c-dividend)]"
                aria-label={`${it.title} 완료 표시`}
              />
              <span className="num w-16 shrink-0 text-xs text-muted">{it.date.replace("-", ".")}</span>
              <span className={`min-w-0 flex-1 text-sm ${it.done ? "text-muted line-through" : "text-fg"}`}>{it.title}</span>
              {it.date === p.home.targetDate && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-fg-2">목표</span>}
              <button
                onClick={() => setTimeline((t) => t.filter((x) => x.id !== it.id))}
                className="text-xs text-muted opacity-0 transition group-hover:opacity-100 focus:opacity-100"
                aria-label={`${it.title} 삭제`}
              >
                삭제
              </button>
            </div>
          </li>
        ))}
      </ol>

      <form
        className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          setTimeline((t) => [...t, { id: `t${Date.now().toString(36)}`, title: title.trim(), date, done: false }]);
          setTitle("");
        }}
      >
        <input className="input min-w-0 basis-full sm:basis-0 sm:flex-1" placeholder="새 할 일 (예: 전입신고, 확정일자 받기)" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className="input w-auto flex-1 sm:flex-none" type="month" value={date} onChange={(e) => setDate(e.target.value)} aria-label="예정 월" />
        <button className="btn">추가</button>
      </form>
    </Card>
  );
}
