import type { AssetClass, Holding, PriceMeta } from "./types";

export type ApiQuote = { market: "KR" | "US"; code: string; name?: string; price: number; changePct: number | null; asOf: string; basis: "close" | "live" };
export type QuotesResponse = {
  quotes: Record<string, ApiQuote>;
  missing: string[];
  errors: { KR: string | null; US: string | null };
  fetchedAt: string;
};
export type SymbolHit = { market: "KR" | "US"; code: string; name: string; kind: string };

export const STALE_MS = 60 * 60 * 1000; // 자동 갱신 주기

/** 종목 → 시세 키 (KR:005930 / US:QQQ). 코드가 이상하면 null */
export function quoteKey(h: Pick<Holding, "market" | "ticker">) {
  const t = h.ticker.trim().toUpperCase();
  if (h.market === "KR") {
    const c = t.replace(/^A(?=[0-9])/, "");
    return /^[0-9A-Z]{6}$/.test(c) ? `KR:${c}` : null;
  }
  return /^[A-Z][A-Z0-9.\-]{0,9}$/.test(t) ? `US:${t}` : null;
}

export function holdingsSignature(holdings: Holding[]) {
  return Array.from(new Set(holdings.map(quoteKey).filter(Boolean))).sort().join(",");
}

export function needsRefresh(holdings: Holding[], meta?: PriceMeta) {
  const sig = holdingsSignature(holdings);
  if (!sig) return false;
  if (!meta) return true;
  return meta.signature !== sig || Date.now() - new Date(meta.fetchedAt).getTime() > STALE_MS;
}

export async function fetchQuotes(holdings: Holding[]): Promise<QuotesResponse> {
  const keys = holdingsSignature(holdings).split(",").filter(Boolean);
  const kr = keys.filter((k) => k.startsWith("KR:")).map((k) => k.slice(3));
  const us = keys.filter((k) => k.startsWith("US:")).map((k) => k.slice(3));
  const res = await fetch(`/api/quotes?kr=${kr.join(",")}&us=${us.join(",")}`);
  if (!res.ok) throw new Error(`시세 서버 오류 (HTTP ${res.status})`);
  return res.json();
}

/** 받은 시세를 종목에 반영 */
export function applyQuotes(holdings: Holding[], r: QuotesResponse) {
  let updated = 0;
  const next = holdings.map((h) => {
    const k = quoteKey(h);
    const q = k ? r.quotes[k] : undefined;
    if (!q) return h;
    updated++;
    const unnamed = !h.name.trim() || h.name === "새 종목";
    return { ...h, currentPrice: q.price, name: unnamed && q.name ? q.name : h.name };
  });
  const latest = (m: "KR" | "US") =>
    Object.values(r.quotes)
      .filter((q) => q.market === m)
      .map((q) => q.asOf)
      .sort()
      .at(-1) ?? null;
  const meta: PriceMeta = { fetchedAt: r.fetchedAt, signature: holdingsSignature(holdings), krAsOf: latest("KR"), usAsOf: latest("US"), errors: r.errors };
  return { holdings: next, meta, updated, missing: r.missing };
}

// ── 표시용 ─────────────────────────────

export function relTime(iso: string, now = Date.now()) {
  const m = Math.round((now - new Date(iso).getTime()) / 60000);
  if (m < 1) return "방금";
  if (m < 60) return `${m}분 전`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}시간 전`;
  return `${Math.round(h / 24)}일 전`;
}

export function krDateLabel(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} 종가`;
}

/** 종목 이름·티커로 자산군 추정 (선택 시 기본값, 사용자가 바꿀 수 있음) */
const SAFE_TICKERS = new Set(["TLT", "IEF", "SHY", "BND", "AGG", "SGOV", "BIL", "SHV", "VGSH", "GOVT", "TIP", "VCIT", "LQD"]);
const DIVIDEND_TICKERS = new Set(["SCHD", "VYM", "JEPI", "JEPQ", "DGRO", "HDV", "SPYD", "DVY", "NOBL", "VIG", "O", "QYLD"]);
export function guessAssetClass(name: string, code: string): AssetClass {
  const t = code.trim().toUpperCase();
  if (SAFE_TICKERS.has(t)) return "safe";
  if (DIVIDEND_TICKERS.has(t)) return "dividend";
  const n = name.toUpperCase();
  if (/채권|국채|국고채|단기채|머니마켓|MMF|CD금리|KOFR|TREASURY|\bBOND\b/.test(n)) return "safe";
  if (/배당|리츠|\bREIT|DIVIDEND|INCOME/.test(n)) return "dividend";
  return "growth";
}
