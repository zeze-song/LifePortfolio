"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import seed from "@/data/portfolio.json";
import { currentSnapshot } from "./calc";
import { applyQuotes, fetchQuotes, needsRefresh } from "./quotes";
import type { Portfolio } from "./types";

const STORAGE_KEY = "life-portfolio.v2";
// 샘플 데이터가 들어 있던 이전 저장분 — 불러오지 않고 삭제
const LEGACY_KEYS = ["life-portfolio.v1"];
export const SEED = seed as Portfolio;

type Fx = { rate: number; live: boolean; updatedAt: string | null };

type Store = {
  portfolio: Portfolio;
  hydrated: boolean;
  fx: Fx;
  update: (fn: (p: Portfolio) => Portfolio) => void;
  replace: (p: Portfolio) => void;
  reset: () => void;
  saveSnapshot: (month: string) => void;
  quoteStatus: { loading: boolean; error: string | null };
  refreshQuotes: (force?: boolean) => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

/** 계좌 기능 이전 데이터 → 모든 종목을 "일반" 계좌로 옮겨 호환 */
export function normalize(p: Portfolio): Portfolio {
  const accounts = Array.isArray(p.investing.accounts) ? p.investing.accounts : [];
  const fallback = { id: "acc-general", type: "일반" as const, name: "일반 위탁계좌", broker: "", cash: 0, cashRate: 0, yearContribution: 0 };
  // 계좌가 없는 종목이 있을 때만 "일반" 계좌를 만들어 옮김 (빈 데이터에는 아무것도 추가하지 않음)
  const needsFallback = p.investing.holdings.some((h) => !accounts.some((a) => a.id === h.accountId));
  const fixedAccounts = needsFallback && !accounts.some((a) => a.id === fallback.id) ? [...accounts, fallback] : accounts;
  return {
    ...p,
    investing: {
      ...p.investing,
      accounts: fixedAccounts,
      holdings: p.investing.holdings.map((h) => (fixedAccounts.some((a) => a.id === h.accountId) ? h : { ...h, accountId: fallback.id })),
    },
  };
}

function isPortfolio(x: unknown): x is Portfolio {
  const p = x as Portfolio;
  return !!p && p.version === 1 && !!p.savings && !!p.investing && !!p.home && Array.isArray(p.history);
}

export function PortfolioProvider({ children }: { children: React.ReactNode }) {
  const [portfolio, setPortfolio] = useState<Portfolio>(SEED);
  const [hydrated, setHydrated] = useState(false);
  const [liveFx, setLiveFx] = useState<{ rate: number; updatedAt: string } | null>(null);

  // localStorage → 상태 (SSR 결과와 어긋나지 않도록 마운트 후에 읽음)
  useEffect(() => {
    try {
      LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (isPortfolio(parsed)) setPortfolio(normalize(parsed));
      }
    } catch {
      /* 손상된 데이터는 무시하고 샘플로 시작 */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(portfolio));
    } catch {
      /* 저장 공간 부족 등 */
    }
  }, [portfolio, hydrated]);

  // 실시간 환율 (실패하면 마지막 기록 환율 사용)
  useEffect(() => {
    let cancelled = false;
    fetch("/api/fx")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.rate) setLiveFx({ rate: d.rate, updatedAt: d.updatedAt });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const fx: Fx = liveFx
    ? { rate: liveFx.rate, live: true, updatedAt: liveFx.updatedAt }
    : { rate: portfolio.investing.usdkrw, live: false, updatedAt: null };

  const update = useCallback((fn: (p: Portfolio) => Portfolio) => {
    setPortfolio((p) => ({ ...fn(p), updatedAt: new Date().toISOString().slice(0, 10) }));
  }, []);

  const replace = useCallback((p: Portfolio) => {
    if (!isPortfolio(p)) throw new Error("형식이 올바르지 않은 파일이에요 (version: 1 포트폴리오 JSON 필요)");
    setPortfolio(normalize(p));
  }, []);

  const reset = useCallback(() => setPortfolio(SEED), []);

  // ── 시세 자동 갱신: 앱을 열 때·종목이 바뀔 때·1시간 지났을 때 ──
  const [quoteStatus, setQuoteStatus] = useState<{ loading: boolean; error: string | null }>({ loading: false, error: null });
  const inFlight = useRef(false);
  const portfolioRef = useRef(portfolio);
  portfolioRef.current = portfolio;

  const refreshQuotes = useCallback(async (force = false) => {
    const p = portfolioRef.current;
    if (inFlight.current || (!force && !needsRefresh(p.investing.holdings, p.investing.priceMeta))) return;
    if (!p.investing.holdings.length) return;
    inFlight.current = true;
    setQuoteStatus({ loading: true, error: null });
    try {
      const r = await fetchQuotes(p.investing.holdings);
      // 받는 동안 사용자가 바꾼 내용을 덮지 않도록 최신 상태에 반영 (updatedAt은 건드리지 않음)
      setPortfolio((cur) => {
        const a = applyQuotes(cur.investing.holdings, r);
        return { ...cur, investing: { ...cur.investing, holdings: a.holdings, priceMeta: a.meta } };
      });
      const err = [r.errors.KR, r.errors.US].filter(Boolean).join(" · ");
      setQuoteStatus({ loading: false, error: err || null });
    } catch (e) {
      setQuoteStatus({ loading: false, error: e instanceof Error ? e.message : "시세를 불러오지 못했어요" });
    } finally {
      inFlight.current = false;
    }
  }, []);

  const holdingsSig = portfolio.investing.holdings.map((h) => `${h.market}:${h.ticker}`).join(",");
  useEffect(() => {
    if (hydrated) refreshQuotes();
  }, [hydrated, holdingsSig, refreshQuotes]);
  // 화면이 열려 있는 동안에도 주기적으로 확인
  useEffect(() => {
    if (!hydrated) return;
    const t = setInterval(() => refreshQuotes(), 10 * 60 * 1000);
    return () => clearInterval(t);
  }, [hydrated, refreshQuotes]);

  const saveSnapshot = useCallback(
    (month: string) => {
      setPortfolio((p) => {
        const snap = currentSnapshot(p, fx.rate, month);
        const history = [...p.history.filter((h) => h.month !== month), snap].sort((a, b) => a.month.localeCompare(b.month));
        return { ...p, history, investing: { ...p.investing, usdkrw: Math.round(fx.rate) }, updatedAt: new Date().toISOString().slice(0, 10) };
      });
    },
    [fx.rate]
  );

  const value = useMemo(
    () => ({ portfolio, hydrated, fx, update, replace, reset, saveSnapshot, quoteStatus, refreshQuotes }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [portfolio, hydrated, fx.rate, fx.live, update, replace, reset, saveSnapshot, quoteStatus, refreshQuotes]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePortfolio() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePortfolio must be used inside PortfolioProvider");
  return ctx;
}
