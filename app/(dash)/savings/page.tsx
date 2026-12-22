"use client";

import { usePortfolio } from "@/lib/store";
import { emergencyStatus, installmentStatus, monthlyFlow, savingsTotal } from "@/lib/calc";
import { manwon, pct, won } from "@/lib/format";
import { Card, Progress, Ring, Stat } from "@/components/ui";
import { EmptyState } from "@/components/EmptyState";

// 청약 납입 회차 이정표 (민영 1순위 24회 등 일반적 기준)
const SUB_MILESTONES = [
  { count: 12, label: "수도권 외 1순위" },
  { count: 24, label: "1순위(수도권)" },
  { count: 60, label: "공공 가점 유리" },
  { count: 120, label: "10년 납입" },
];

export default function SavingsPage() {
  const { portfolio: p } = usePortfolio();
  const { installments, emergency, subscription } = p.savings;
  const total = savingsTotal(p);
  const flow = monthlyFlow(p);
  const em = emergencyStatus(p);
  const subMax = Math.max(120, subscription.paidCount);

  return (
    <div className="space-y-4">
      <div className="card card-pad grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="저축 총액" value={manwon(total)} />
        <Stat label="월 납입 (적금·청약)" value={manwon(flow.installments + flow.subscription)} />
        <Stat label="비상금" value={manwon(emergency.balance)} sub={`생활비 ${em.months.toFixed(1)}개월치`} />
        <Stat label="청약 납입" value={`${subscription.paidCount}회`} sub={manwon(subscription.balance)} />
      </div>

      <h2 className="pt-2 text-sm font-semibold text-fg-2">만기 적금 현황</h2>
      {installments.length === 0 && (
        <div className="card">
          <EmptyState compact title="등록된 적금이 없어요" desc="청년도약계좌·정기적금 등을 등록하면 만기 D-Day가 표시돼요." href="/record" cta="적금 등록 →" />
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {installments.map((i) => {
          const s = installmentStatus(i);
          const done = s.dDay <= 0;
          return (
            <Card key={i.id}>
              <div className="flex items-center gap-4">
                <Ring value={s.progress} size={84}>
                  <span className="num text-sm">{done ? "만기" : `D-${s.dDay}`}</span>
                  <span className="text-[10px] text-muted">{pct(s.progress * 100, 0)}</span>
                </Ring>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted">{i.bank}</p>
                  <p className="truncate font-semibold">{i.name}</p>
                  <p className="num mt-1 text-xl">{manwon(i.balance)}</p>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs">
                <div>
                  <dt className="text-muted">월 납입</dt>
                  <dd className="num mt-0.5 text-sm">{manwon(i.monthly)}</dd>
                </div>
                <div>
                  <dt className="text-muted">금리</dt>
                  <dd className="num mt-0.5 text-sm">연 {i.rate}%</dd>
                </div>
                <div>
                  <dt className="text-muted">만기 {i.maturityDate.slice(0, 7).replace("-", ".")}</dt>
                  <dd className="num mt-0.5 text-sm" title="월납입 × 개월 + 단리 이자 근사, 세전">
                    ≈ {manwon(s.maturityEstimate)}
                  </dd>
                </div>
              </dl>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="비상금 파킹통장" action={<span className="text-xs text-muted">{emergency.name} · 연 {emergency.rate}%</span>}>
          <div className="flex items-baseline justify-between">
            <p className="num text-2xl">{manwon(emergency.balance)}</p>
            <p className="text-sm text-fg-2">
              목표 <span className="num">{manwon(em.target)}</span>
            </p>
          </div>
          <div className="relative mt-3">
            <Progress value={em.ratio} height={12} label="비상금 달성률" />
            {/* 3개월 / 6개월 눈금 */}
            {[3, 6].filter((m) => m < emergency.targetMonths + 0.01).map((m) => (
              <span
                key={m}
                className="absolute top-0 h-3 w-0.5 bg-surface"
                style={{ left: `${(m / emergency.targetMonths) * 100}%` }}
                aria-hidden
              />
            ))}
          </div>
          <div className="relative mt-1.5 h-4 text-xs text-muted">
            <span className="absolute left-0">0</span>
            {emergency.targetMonths > 3 && (
              <span className="absolute -translate-x-1/2" style={{ left: `${(3 / emergency.targetMonths) * 100}%` }}>
                3개월
              </span>
            )}
            <span className="absolute right-0">{emergency.targetMonths}개월</span>
          </div>
          <p className="mt-3 text-sm text-fg-2">
            {p.profile.monthlyExpense === 0 ? (
              <span className="text-muted">월간 기록에서 월 생활비를 입력하면 목표 금액이 계산돼요.</span>
            ) : em.ratio >= 1 ? (
              "목표 달성! 초과분은 투자나 주거 시드로 옮겨도 좋아요."
            ) : (
              <>
                월 생활비 {manwon(p.profile.monthlyExpense)} 기준 <b className="text-fg">{manwon(em.target - emergency.balance)}</b> 더 모으면 목표 달성 (
                {pct(em.ratio * 100, 0)})
              </>
            )}
          </p>
        </Card>

        <Card title={subscription.name} action={<span className="text-xs text-muted">{subscription.startDate ? `${subscription.startDate.slice(0, 7)} 가입` : "가입일 미입력"}</span>}>
          <div className="flex items-baseline justify-between">
            <p className="num text-2xl">
              {subscription.paidCount}
              <span className="text-base font-medium text-muted">회</span>
            </p>
            <p className="num text-sm text-fg-2">{won(subscription.balance)}</p>
          </div>
          <div className="relative mt-3">
            <Progress value={subscription.paidCount / subMax} height={12} label="청약 납입 회차" />
          </div>
          <ul className="mt-3 space-y-1.5 text-sm">
            {SUB_MILESTONES.map((m) => {
              const ok = subscription.paidCount >= m.count;
              return (
                <li key={m.count} className="flex items-center gap-2">
                  <span className={`grid size-4 place-items-center rounded-full text-[10px] ${ok ? "bg-savings text-white" : "border border-line text-muted"}`} aria-hidden>
                    {ok ? "✓" : ""}
                  </span>
                  <span className={ok ? "text-fg" : "text-muted"}>
                    {m.count}회 · {m.label}
                  </span>
                  {!ok && <span className="ml-auto text-xs text-muted">{m.count - subscription.paidCount}회 남음</span>}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-muted">월 {manwon(subscription.monthly)} 납입 중 · 회차 기준은 일반적 예시로, 공고별 조건을 확인하세요.</p>
        </Card>
      </div>
    </div>
  );
}
