import type { AccountType, AssetClass, HomePlan, Holding, Installment, Portfolio, Snapshot } from "./types";

const DAY = 86_400_000;

export const ASSET_CLASS_LABEL: Record<AssetClass, string> = {
  growth: "성장",
  dividend: "배당",
  safe: "안전",
};

export function currentMonth(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function addMonths(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return currentMonth(d);
}

export function monthsBetween(fromYm: string, toYm: string) {
  const [y1, m1] = fromYm.split("-").map(Number);
  const [y2, m2] = toYm.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}

// ── 저축 ─────────────────────────────────────

export function installmentStatus(i: Installment, today = new Date()) {
  const start = new Date(i.startDate).getTime();
  const end = new Date(i.maturityDate).getTime();
  const now = today.getTime();
  const progress = Math.min(1, Math.max(0, (now - start) / (end - start)));
  const dDay = Math.ceil((end - now) / DAY);
  const totalMonths = Math.max(1, Math.round((end - start) / (DAY * 30.4375)));
  // 적금 단리 이자 근사: 월납입 × n(n+1)/2 × (연이율/12), 세전
  const principal = i.monthly * totalMonths;
  const interest = (i.monthly * totalMonths * (totalMonths + 1)) / 2 * (i.rate / 100 / 12);
  return { progress, dDay, totalMonths, maturityEstimate: Math.round(principal + interest) };
}

export function savingsTotal(p: Portfolio) {
  const { installments, emergency, subscription } = p.savings;
  return installments.reduce((s, i) => s + i.balance, 0) + emergency.balance + subscription.balance;
}

export function emergencyStatus(p: Portfolio) {
  const target = p.profile.monthlyExpense * p.savings.emergency.targetMonths;
  const months = p.profile.monthlyExpense ? p.savings.emergency.balance / p.profile.monthlyExpense : 0;
  return { target, ratio: target ? p.savings.emergency.balance / target : 0, months };
}

// ── 투자 ─────────────────────────────────────

export function holdingValue(h: Holding, fx: number) {
  return h.quantity * h.currentPrice * (h.market === "US" ? fx : 1);
}

export function holdingCost(h: Holding, avgBuyRate: number) {
  return h.quantity * h.avgPrice * (h.market === "US" ? avgBuyRate : 1);
}

/** accountId를 주면 그 계좌만 집계. 예수금·CMA 잔액은 평가액·원금 양쪽에 포함(손익 0) */
export function investingSummary(p: Portfolio, fx: number, accountId: string | null = null) {
  // 달러 평균 매입 환율을 아직 안 넣었으면 현재 환율로 간주 (환율 손익 0)
  const avgBuyRate = p.investing.avgBuyRate || fx;
  const accounts = p.investing.accounts.filter((a) => !accountId || a.id === accountId);
  const holdings = p.investing.holdings.filter((h) => !accountId || h.accountId === accountId);
  const accountName = new Map(p.investing.accounts.map((a) => [a.id, a]));
  const rows = holdings.map((h) => {
    const value = holdingValue(h, fx);
    const cost = holdingCost(h, avgBuyRate);
    return { ...h, account: accountName.get(h.accountId), value, cost, pnl: value - cost, ret: cost ? ((value - cost) / cost) * 100 : 0 };
  });
  const cash = accounts.reduce((s, a) => s + a.cash, 0);
  const holdingValueSum = rows.reduce((s, r) => s + r.value, 0);
  const holdingCostSum = rows.reduce((s, r) => s + r.cost, 0);
  const value = holdingValueSum + cash;
  const cost = holdingCostSum + cash;

  const byClass = (["growth", "dividend", "safe"] as AssetClass[]).map((c) => {
    const v = rows.filter((r) => r.assetClass === c).reduce((s, r) => s + r.value, 0);
    return { key: c, label: ASSET_CLASS_LABEL[c], value: v, share: value ? v / value : 0 };
  });

  // 환율 효과: 미국 자산의 달러 기준 수익률 vs 원화 기준 수익률
  const us = rows.filter((r) => r.market === "US");
  const usdValue = us.reduce((s, r) => s + r.quantity * r.currentPrice, 0);
  const usdCost = us.reduce((s, r) => s + r.quantity * r.avgPrice, 0);
  const usdRet = usdCost ? (usdValue / usdCost - 1) * 100 : 0;
  const krwRet = usdCost && avgBuyRate ? ((usdValue * fx) / (usdCost * avgBuyRate) - 1) * 100 : 0;
  const fxRet = avgBuyRate ? (fx / avgBuyRate - 1) * 100 : 0;
  const fxGain = avgBuyRate ? usdValue * (fx - avgBuyRate) : 0; // 환율 변동으로 생긴 원화 손익

  const monthly = holdings.reduce((s, h) => s + h.monthlyContribution, 0);
  const pnl = holdingValueSum - holdingCostSum;

  return {
    rows: rows.sort((a, b) => b.value - a.value),
    value,
    cost,
    cash,
    pnl,
    ret: holdingCostSum ? (pnl / holdingCostSum) * 100 : 0,
    byClass,
    monthly,
    fx: { usdValue, usdCost, usdRet, krwRet, fxRet, fxGain, krwValue: usdValue * fx },
  };
}

// ── 계좌 유형 (IRP · ISA · 연금저축 · CMA) ─────

export const ACCOUNT_TYPES: AccountType[] = ["IRP", "ISA", "연금저축", "CMA", "일반"];

export const ACCOUNT_META: Record<AccountType, { label: string; desc: string }> = {
  IRP: { label: "IRP", desc: "개인형 퇴직연금 · 세액공제, 위험자산 70% 한도" },
  ISA: { label: "ISA", desc: "개인종합자산관리 · 비과세·분리과세" },
  연금저축: { label: "연금저축", desc: "연금저축펀드 · 세액공제 연 600만" },
  CMA: { label: "CMA", desc: "증권사 파킹 · 매일 이자" },
  일반: { label: "일반", desc: "일반 위탁계좌 (해외주식 등)" },
};

// 2026년 기준 일반적인 한도 (세법 개정 시 바뀔 수 있음)
export const TAX_LIMITS = {
  pensionDeduction: 6_000_000, // 연금저축 세액공제 한도
  pensionIrpDeduction: 9_000_000, // 연금저축 + IRP 합산 세액공제 한도
  pensionAnnualCap: 18_000_000, // 연금계좌 합산 연 납입 한도
  isaAnnualCap: 20_000_000, // ISA 연 납입 한도
  irpRiskyMax: 0.7, // IRP 위험자산 비중 한도
};

export function accountSummaries(p: Portfolio, fx: number) {
  return p.investing.accounts.map((a) => {
    const s = investingSummary(p, fx, a.id);
    const risky = s.rows.filter((r) => r.assetClass !== "safe").reduce((x, r) => x + r.value, 0);
    return { account: a, ...s, holdingsCount: s.rows.length, riskyShare: s.value ? risky / s.value : 0 };
  });
}

export function taxBenefitStatus(p: Portfolio) {
  const sum = (t: AccountType) => p.investing.accounts.filter((a) => a.type === t).reduce((s, a) => s + a.yearContribution, 0);
  const pension = sum("연금저축");
  const irp = sum("IRP");
  const isa = sum("ISA");
  const pensionDeductible = Math.min(pension, TAX_LIMITS.pensionDeduction);
  const combinedDeductible = Math.min(pensionDeductible + irp, TAX_LIMITS.pensionIrpDeduction);
  const income = p.home.loan.annualIncome;
  // 총급여 5,500만 이하 16.5%, 초과 13.2% (지방세 포함)
  const creditRate = income <= 55_000_000 ? 0.165 : 0.132;
  return {
    pension,
    irp,
    isa,
    combinedDeductible,
    creditRate,
    expectedRefund: Math.round(combinedDeductible * creditRate),
    hasPension: p.investing.accounts.some((a) => a.type === "연금저축" || a.type === "IRP"),
    hasIsa: p.investing.accounts.some((a) => a.type === "ISA"),
  };
}

// ── 집 ───────────────────────────────────────

export function homeSeed(p: Portfolio) {
  const ids = new Set(p.home.seedAccountIds);
  const sources = [
    ...p.savings.installments.filter((i) => ids.has(i.id)).map((i) => ({ name: i.name, balance: i.balance, monthly: i.monthly })),
    ...(ids.has("housing-sub")
      ? [{ name: p.savings.subscription.name, balance: p.savings.subscription.balance, monthly: p.savings.subscription.monthly }]
      : []),
  ];
  if (p.home.extraSeed) sources.push({ name: "주거 전용 자금", balance: p.home.extraSeed, monthly: 0 });
  return {
    sources,
    total: sources.reduce((s, x) => s + x.balance, 0),
    monthly: sources.reduce((s, x) => s + x.monthly, 0),
  };
}

/** 원리금균등 월 상환액 */
export function amortizedPayment(principal: number, annualRatePct: number, years: number) {
  const n = years * 12;
  const r = annualRatePct / 100 / 12;
  if (n <= 0) return 0;
  if (r === 0) return principal / n;
  return (principal * r) / (1 - (1 + r) ** -n);
}

export type LoanSimInput = {
  type: HomePlan["type"];
  price: number;
  seed: number;
  monthlySaving: number; // 시드 적립 속도
  rate: number;
  years: number;
  annualIncome: number;
  existingAnnualDebtPayment: number;
  ltv: number;
  dsr: number;
  cap: number;
};

export function simulateLoan(x: LoanSimInput, from = currentMonth()) {
  const need = Math.max(0, x.price - x.seed);
  const ltvLimit = (x.price * x.ltv) / 100;

  // 전세대출은 대부분 DSR 미적용, 이자만 납부. 매매는 원리금균등 + DSR 한도.
  let dsrLimit = Infinity;
  if (x.type === "매매") {
    const maxAnnual = Math.max(0, (x.annualIncome * x.dsr) / 100 - x.existingAnnualDebtPayment);
    const unit = amortizedPayment(1, x.rate, x.years) * 12; // 1원 빌릴 때 연 상환액
    dsrLimit = unit > 0 ? maxAnnual / unit : Infinity;
  }
  const capLimit = x.cap > 0 ? x.cap : Infinity;
  const loan = Math.max(0, Math.min(need, ltvLimit, dsrLimit, capLimit));
  const binding =
    loan >= need ? "필요 금액" : loan === ltvLimit ? "LTV" : loan === dsrLimit ? "DSR" : "상품 한도";

  const monthlyPayment =
    x.type === "전세" ? (loan * x.rate) / 100 / 12 : amortizedPayment(loan, x.rate, x.years);
  const gap = Math.max(0, need - loan);
  const monthsToGap = gap === 0 ? 0 : x.monthlySaving > 0 ? Math.ceil(gap / x.monthlySaving) : Infinity;
  const dsrUsed = x.annualIncome
    ? (((x.type === "매매" ? monthlyPayment * 12 : 0) + x.existingAnnualDebtPayment) / x.annualIncome) * 100
    : 0;

  return {
    need,
    ltvLimit,
    dsrLimit,
    loan,
    binding,
    gap,
    monthlyPayment,
    paymentToIncome: x.annualIncome ? (monthlyPayment * 12) / x.annualIncome * 100 : 0,
    dsrUsed,
    monthsToGap,
    readyMonth: Number.isFinite(monthsToGap) ? addMonths(from, monthsToGap) : null,
    selfRatio: x.price ? Math.min(1, x.seed / x.price) : 0,
  };
}

// ── 전체 ─────────────────────────────────────

export function monthlyFlow(p: Portfolio) {
  const installments = p.savings.installments.reduce((s, i) => s + i.monthly, 0);
  const subscription = p.savings.subscription.monthly;
  const investing = p.investing.holdings.reduce((s, h) => s + h.monthlyContribution, 0);
  const total = installments + subscription + investing;
  const income = p.profile.monthlyIncome;
  return {
    installments,
    subscription,
    investing,
    total,
    expense: p.profile.monthlyExpense,
    free: income - total - p.profile.monthlyExpense,
    savingRate: income ? (total / income) * 100 : 0,
  };
}

export function currentSnapshot(p: Portfolio, fx: number, month = currentMonth()): Snapshot {
  const inv = investingSummary(p, fx);
  return { month, savings: savingsTotal(p), investing: Math.round(inv.value), principal: Math.round(inv.cost) };
}

/** 기록된 월별 스냅샷 + (이번 달 기록이 없으면) 현재값을 이어 붙인 추이 */
export function trendSeries(p: Portfolio, fx: number) {
  const now = currentSnapshot(p, fx);
  const hist = [...p.history].sort((a, b) => a.month.localeCompare(b.month));
  const merged = hist.some((h) => h.month === now.month) ? hist : [...hist, now];
  return merged.map((s) => ({ ...s, total: s.savings + s.investing, live: s.month === now.month && !hist.some((h) => h.month === now.month) }));
}

// ── 알림 / 다가오는 일정 ─────────────────────

export type AlertLevel = "높음" | "보통" | "낮음";
export type AlertItem = {
  id: string;
  title: string;
  kind: "만기" | "목표" | "일정" | "기록";
  remain: string; // 남은 기간 표기
  progress: number | null; // 0~1
  level: AlertLevel;
  href: string;
};

export function buildAlerts(p: Portfolio, today = new Date()): AlertItem[] {
  const out: AlertItem[] = [];
  const now = currentMonth(today);

  if (!p.history.some((h) => h.month === now)) {
    out.push({ id: "record", title: "이번 달 자산 기록이 아직 없어요", kind: "기록", remain: "이번 달", progress: null, level: "보통", href: "/record" });
  }

  p.savings.installments.forEach((i) => {
    const s = installmentStatus(i, today);
    if (s.dDay > 0 && s.dDay <= 365) {
      out.push({
        id: `mat-${i.id}`,
        title: `${i.name} 만기`,
        kind: "만기",
        remain: `D-${s.dDay}`,
        progress: s.progress,
        level: s.dDay <= 60 ? "높음" : s.dDay <= 180 ? "보통" : "낮음",
        href: "/savings",
      });
    }
  });

  const em = emergencyStatus(p);
  if (p.profile.monthlyExpense > 0 && em.ratio < 1) {
    out.push({
      id: "emergency",
      title: `비상금 ${p.savings.emergency.targetMonths}개월치 채우기`,
      kind: "목표",
      remain: `${Math.round((em.target - p.savings.emergency.balance) / 1e4).toLocaleString("ko-KR")}만 부족`,
      progress: em.ratio,
      level: em.ratio < 0.5 ? "높음" : "보통",
      href: "/savings",
    });
  }

  const seed = homeSeed(p);
  const sim = simulateLoan({ type: p.home.type, price: p.home.targetPrice, seed: seed.total, monthlySaving: seed.monthly, ...p.home.loan }, now);
  const late = sim.readyMonth && p.home.targetDate ? monthsBetween(p.home.targetDate, sim.readyMonth) : sim.readyMonth ? 0 : Infinity;
  if (p.home.targetPrice > 0) out.push({
    id: "home",
    title: `내 집 마련 (${p.home.type}) 자금`,
    kind: "목표",
    remain: sim.gap === 0 ? "마련 가능" : late > 0 ? `${Number.isFinite(late) ? late + "개월 지연" : "시점 미정"}` : `${monthsBetween(now, sim.readyMonth!)}개월 후`,
    progress: p.home.targetPrice ? Math.min(1, (seed.total + sim.loan) / p.home.targetPrice) : 0,
    level: sim.gap === 0 ? "낮음" : late > 0 ? "높음" : "보통",
    href: "/home",
  });

  p.home.timeline
    .filter((t) => !t.done && !!t.date && monthsBetween(now, t.date) >= 0 && monthsBetween(now, t.date) <= 12)
    .forEach((t) => {
      const m = monthsBetween(now, t.date);
      out.push({
        id: `tl-${t.id}`,
        title: t.title,
        kind: "일정",
        remain: m === 0 ? "이번 달" : `${m}개월 이내`,
        progress: null,
        level: m <= 3 ? "높음" : m <= 6 ? "보통" : "낮음",
        href: "/home",
      });
    });

  const order: Record<AlertLevel, number> = { 높음: 0, 보통: 1, 낮음: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

/** 아무 데이터도 입력하지 않은 상태인지 */
export function isEmptyPortfolio(p: Portfolio) {
  return (
    p.history.length === 0 &&
    p.savings.installments.length === 0 &&
    p.investing.accounts.length === 0 &&
    p.investing.holdings.length === 0 &&
    p.savings.emergency.balance === 0 &&
    p.savings.subscription.balance === 0 &&
    p.home.targetPrice === 0
  );
}
