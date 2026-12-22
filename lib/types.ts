// 금액은 모두 원(KRW) 정수. 단, 미국 종목의 가격(avgPrice/currentPrice)은 USD.

export type Installment = {
  id: string;
  name: string; // 예) 청년도약계좌
  bank: string;
  monthly: number; // 월 납입액
  balance: number; // 현재 잔액(원금+이자)
  rate: number; // 연 금리 %
  startDate: string; // YYYY-MM-DD
  maturityDate: string; // YYYY-MM-DD
};

export type Emergency = {
  name: string;
  balance: number;
  rate: number;
  targetMonths: number; // 생활비 몇 개월치를 목표로
};

export type HousingSubscription = {
  name: string;
  monthly: number;
  paidCount: number; // 인정 납입 회차
  balance: number;
  startDate: string;
};

export type AssetClass = "safe" | "growth" | "dividend";
export type Market = "US" | "KR";

export type AccountType = "IRP" | "ISA" | "연금저축" | "CMA" | "일반";

export type InvestAccount = {
  id: string;
  type: AccountType;
  name: string; // 예) ISA 중개형
  broker: string; // 증권사
  cash: number; // 예수금 / CMA 잔액 (원)
  cashRate: number; // 예수금·CMA 연 이율 %
  yearContribution: number; // 올해 납입액 (세액공제·납입한도 추적용)
};

export type Holding = {
  id: string;
  accountId: string;
  ticker: string;
  name: string;
  market: Market;
  assetClass: AssetClass;
  quantity: number;
  avgPrice: number; // US=USD, KR=KRW
  currentPrice: number; // US=USD, KR=KRW
  monthlyContribution: number; // 월 적립액(원)
};

export type PriceMeta = {
  fetchedAt: string; // 시세를 불러온 시각 (ISO)
  signature: string; // 그때의 종목 목록 — 종목이 바뀌면 즉시 다시 불러옴
  krAsOf: string | null; // 국내 시세 기준 시각 (종가 기준일)
  usAsOf: string | null; // 미국 시세 기준 시각 (마지막 체결)
  errors: { KR: string | null; US: string | null };
};

export type HomeType = "전세" | "매매";

export type TimelineItem = {
  id: string;
  title: string;
  date: string; // YYYY-MM
  done: boolean;
};

export type HomePlan = {
  type: HomeType;
  region: string;
  targetPrice: number;
  targetDate: string; // YYYY-MM
  seedAccountIds: string[]; // 주거 시드로 셀 저축 상품 id (installment id 또는 "housing-sub")
  extraSeed: number; // 그 밖의 주거 전용 자금
  loan: {
    rate: number; // 연 %
    years: number; // 상환 기간
    annualIncome: number;
    existingAnnualDebtPayment: number; // 기존 대출 연간 원리금
    ltv: number; // %
    dsr: number; // %
    cap: number; // 상품 한도(원), 0이면 없음
  };
  timeline: TimelineItem[];
};

export type Snapshot = {
  month: string; // YYYY-MM
  savings: number;
  investing: number;
  principal: number; // 투자 원금(원화)
};

export type Portfolio = {
  version: 1;
  updatedAt: string;
  profile: {
    name: string;
    monthlyIncome: number; // 세후 월 소득
    monthlyExpense: number; // 월 생활비
  };
  savings: {
    installments: Installment[];
    emergency: Emergency;
    subscription: HousingSubscription;
  };
  investing: {
    usdkrw: number; // 마지막으로 기록한 환율 (실시간 환율 실패 시 사용)
    avgBuyRate: number; // 달러 평균 매입 환율
    accounts: InvestAccount[];
    holdings: Holding[];
    priceMeta?: PriceMeta; // 마지막 시세 자동 갱신 정보
  };
  home: HomePlan;
  history: Snapshot[];
};
