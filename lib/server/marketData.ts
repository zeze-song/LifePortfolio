// 시세 데이터 출처 (서버 전용). 출처를 바꾸려면 이 파일의 provider만 교체하면 됨.
//  - 국내(KR): 공공데이터포털 금융위원회 시세 API — 최근 거래일 종가 (실시간 아님)
//  - 미국(US): Finnhub — 현재가 (무료 요금제, 지연될 수 있음)
import "server-only";

export type Market = "KR" | "US";

export type Quote = {
  market: Market;
  code: string; // KR: 6자리 단축코드, US: 티커
  name?: string;
  price: number; // KR: 원, US: USD
  changePct: number | null;
  asOf: string; // ISO 시각 (KR은 기준일 15:30 KST, US는 마지막 체결 시각)
  basis: "close" | "live"; // 종가 / 현재가
  source: "data.go.kr" | "finnhub";
};

export type SymbolHit = {
  market: Market;
  code: string;
  name: string;
  kind: string; // 주식 · ETF · ETN · Stock · ETP …
};

export class ProviderError extends Error {
  constructor(
    message: string,
    public code: "config" | "auth" | "limit" | "upstream" = "upstream"
  ) {
    super(message);
  }
}

// ── 공통 캐시 (서버 인스턴스 메모리) ─────────────────────
const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await fn();
  cache.set(key, { at: Date.now(), value });
  return value;
}

// ═══════════════════ 국내: 공공데이터포털 ═══════════════════
const DATA_BASE = process.env.DATA_GO_KR_BASE ?? "https://apis.data.go.kr/1160100";
const KR_SOURCES = [
  { kind: "주식", path: "GetStockSecuritiesInfoService_V3/getStockPriceInfo_V3" },
  { kind: "ETF", path: "GetSecuritiesProductInfoService_V3/getETFPriceInfo_V3" },
  { kind: "ETN", path: "GetSecuritiesProductInfoService_V3/getETNPriceInfo_V3" },
] as const;

const DATA_ERRORS: Record<string, [string, ProviderError["code"]]> = {
  SERVICE_KEY_IS_NOT_REGISTERED_ERROR: ["공공데이터 인증키가 등록되지 않았어요 (승인 직후면 1~2시간 뒤 반영).", "auth"],
  SERVICE_ACCESS_DENIED_ERROR: ["공공데이터: 주식시세정보·증권상품시세정보 둘 다 활용신청이 필요해요.", "auth"],
  LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR: ["공공데이터: 오늘 호출 한도를 넘었어요.", "limit"],
  NO_OPENAPI_SERVICE_ERROR: ["공공데이터 시세 서비스 주소가 바뀌었거나 폐기됐어요.", "upstream"],
};

function dataKey() {
  const raw = process.env.DATA_GO_KR_KEY?.trim();
  if (!raw) return null;
  try {
    return raw.includes("%") ? decodeURIComponent(raw) : raw; // Encoding 키도 허용
  } catch {
    return raw;
  }
}

function ymd(d: Date) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
}

type Item = Record<string, string | number | undefined>;

async function dataGoKr(path: string, params: Record<string, string>): Promise<Item[]> {
  const key = dataKey();
  if (!key) throw new ProviderError("공공데이터포털 인증키(DATA_GO_KR_KEY)가 설정되지 않았어요.", "config");
  const q = new URLSearchParams({ serviceKey: key, resultType: "json", pageNo: "1", ...params });
  const res = await fetch(`${DATA_BASE}/${path}?${q}`, { cache: "no-store" });
  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    const code = /<errMsg>([^<]+)/.exec(text)?.[1] ?? "";
    const known = DATA_ERRORS[code];
    throw new ProviderError(known?.[0] ?? /<returnAuthMsg>([^<]+)/.exec(text)?.[1] ?? `공공데이터 HTTP ${res.status}`, known?.[1]);
  }
  const g = (json as { OpenAPI_ServiceResponse?: { cmmMsgHeader?: { errMsg?: string; returnAuthMsg?: string } } }).OpenAPI_ServiceResponse?.cmmMsgHeader;
  if (g) {
    const known = DATA_ERRORS[g.errMsg ?? ""];
    throw new ProviderError(known?.[0] ?? g.returnAuthMsg ?? g.errMsg ?? "공공데이터 오류", known?.[1]);
  }
  const resp = (json as { response?: { header?: { resultCode?: string; resultMsg?: string }; body?: { items?: { item?: Item | Item[] } | string } } }).response;
  if (resp?.header?.resultCode && resp.header.resultCode !== "00") {
    throw new ProviderError(`공공데이터: ${resp.header.resultMsg ?? resp.header.resultCode}`);
  }
  const items = resp?.body?.items;
  if (!items || typeof items === "string") return [];
  const it = items.item;
  return Array.isArray(it) ? it : it ? [it] : [];
}

const normCode = (v: unknown) => String(v ?? "").replace(/^A/, "");

async function krQuote(code: string): Promise<Quote | null> {
  return cached(`kr:q:${code}`, 60 * 60 * 1000, async () => {
    const begin = new Date();
    begin.setDate(begin.getDate() - 21);
    let firstError: ProviderError | null = null;
    for (const src of KR_SOURCES) {
      let rows: Item[];
      try {
        rows = (await dataGoKr(src.path, { numOfRows: "30", likeSrtnCd: code, beginBasDt: ymd(begin) })).filter((i) => normCode(i.srtnCd) === code);
      } catch (e) {
        // 예: 주식시세는 승인됐지만 증권상품(ETF)은 아직 → ETF만 실패, 나머지는 계속
        if (e instanceof ProviderError && e.code === "config") throw e;
        firstError ??= e instanceof ProviderError ? e : new ProviderError(String(e));
        continue;
      }
      if (!rows.length) continue;
      const r = rows.reduce((a, b) => (String(b.basDt) > String(a.basDt) ? b : a));
      const d = String(r.basDt ?? "");
      const price = Number(r.clpr);
      if (!Number.isFinite(price) || price <= 0) continue;
      return {
        market: "KR",
        code,
        name: String(r.itmsNm ?? ""),
        price,
        changePct: r.fltRt !== undefined ? Number(r.fltRt) : null,
        asOf: d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}T15:30:00+09:00` : new Date().toISOString(),
        basis: "close",
        source: "data.go.kr",
      } satisfies Quote;
    }
    if (firstError) throw firstError; // 못 찾았고 일부 출처가 실패 → 원인을 알려줌 (캐시하지 않음)
    return null;
  });
}

async function krSearch(q: string): Promise<SymbolHit[]> {
  return cached(`kr:s:${q}`, 6 * 60 * 60 * 1000, async () => {
    const begin = new Date();
    begin.setDate(begin.getDate() - 7); // 최근 1주 데이터에서 종목 목록 추출
    const isCode = /^[0-9A-Z]{6}$/i.test(q);
    const settled = await Promise.allSettled(
      KR_SOURCES.map(async (src) => {
        const rows = await dataGoKr(src.path, {
          numOfRows: "60",
          beginBasDt: ymd(begin),
          ...(isCode ? { likeSrtnCd: q.toUpperCase() } : { likeItmsNm: q }),
        });
        return rows.map((r) => ({ market: "KR" as const, code: normCode(r.srtnCd), name: String(r.itmsNm ?? ""), kind: src.kind }));
      })
    );
    const failed: { kind: string; reason: unknown }[] = [];
    settled.forEach((r, i) => {
      if (r.status === "rejected") failed.push({ kind: KR_SOURCES[i].kind, reason: r.reason });
    });
    if (failed.length === KR_SOURCES.length) throw failed[0].reason; // 전부 실패
    const lists = settled.map((r) => (r.status === "fulfilled" ? r.value : []));
    const seen = new Set<string>();
    const hits = lists
      .flat()
      .filter((h) => h.code && !seen.has(h.code) && seen.add(h.code))
      .sort((a, b) => Number(!a.name.startsWith(q)) - Number(!b.name.startsWith(q)) || a.name.length - b.name.length);
    if (failed.length) {
      // 일부만 실패: 결과는 돌려주고, 경고는 호출부에서 보여줌 (경고가 있으면 캐시하지 않음)
      throw new PartialResult(hits, `${failed.map((f) => f.kind).join("·")} 검색 불가: ${failed[0].reason instanceof Error ? failed[0].reason.message : String(failed[0].reason)}`);
    }
    return hits;
  });
}

/** 일부 출처만 실패했을 때 결과 + 경고를 함께 전달 */
class PartialResult extends Error {
  constructor(
    public hits: SymbolHit[],
    message: string
  ) {
    super(message);
  }
}

// ═══════════════════ 미국: Finnhub ═══════════════════
const FINNHUB_BASE = process.env.FINNHUB_BASE ?? "https://finnhub.io/api/v1";

async function finnhub<T>(path: string, params: Record<string, string>): Promise<T> {
  const token = process.env.FINNHUB_API_KEY?.trim();
  if (!token) throw new ProviderError("Finnhub API 키(FINNHUB_API_KEY)가 설정되지 않았어요.", "config");
  const res = await fetch(`${FINNHUB_BASE}/${path}?${new URLSearchParams({ ...params, token })}`, { cache: "no-store" });
  if (res.status === 401 || res.status === 403) throw new ProviderError("Finnhub API 키가 올바르지 않아요.", "auth");
  if (res.status === 429) throw new ProviderError("Finnhub 호출 한도(분당)를 넘었어요. 잠시 후 다시 시도돼요.", "limit");
  if (!res.ok) throw new ProviderError(`Finnhub HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

async function usQuote(symbol: string): Promise<Quote | null> {
  return cached(`us:q:${symbol}`, 2 * 60 * 1000, async () => {
    const q = await finnhub<{ c: number; dp: number | null; t: number }>("quote", { symbol });
    if (!q || !q.c) return null; // 없는 티커는 c=0
    return {
      market: "US",
      code: symbol,
      price: q.c,
      changePct: q.dp ?? null,
      asOf: q.t ? new Date(q.t * 1000).toISOString() : new Date().toISOString(),
      basis: "live",
      source: "finnhub",
    } satisfies Quote;
  });
}

async function usSearch(q: string): Promise<SymbolHit[]> {
  return cached(`us:s:${q.toUpperCase()}`, 6 * 60 * 60 * 1000, async () => {
    const r = await finnhub<{ result?: { symbol: string; displaySymbol: string; description: string; type: string }[] }>("search", { q, exchange: "US" });
    return (r.result ?? [])
      .filter((x) => x.symbol && !x.symbol.includes(".") && !x.symbol.includes(":")) // 미국 상장만
      .slice(0, 12)
      .map((x) => ({ market: "US" as const, code: x.symbol, name: x.description, kind: x.type === "ETP" ? "ETF" : x.type || "Stock" }));
  });
}

// ═══════════════════ 공개 함수 ═══════════════════

async function pool<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>) {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  return out;
}

export async function getQuotes(req: { kr: string[]; us: string[] }) {
  const quotes: Record<string, Quote> = {};
  const missing: string[] = [];
  const errors: Record<Market, string | null> = { KR: null, US: null };

  const run = async (market: Market, codes: string[], fn: (c: string) => Promise<Quote | null>, size: number) => {
    if (!codes.length) return;
    await pool(codes, size, async (c) => {
      try {
        const q = await fn(c);
        if (q) quotes[`${market}:${c}`] = q;
        else missing.push(`${market}:${c}`);
      } catch (e) {
        errors[market] ??= e instanceof Error ? e.message : String(e);
        missing.push(`${market}:${c}`);
      }
    });
  };
  await Promise.all([run("KR", req.kr, krQuote, 3), run("US", req.us, usQuote, 5)]);
  return { quotes, missing, errors };
}

export async function searchSymbols(q: string) {
  const errors: Record<Market, string | null> = { KR: null, US: null };
  const hasHangul = /[가-힣]/.test(q);
  const isKrCode = /^[0-9][0-9A-Z]{5}$/i.test(q);
  const [kr, us] = await Promise.all([
    krSearch(q).catch((e) => {
      errors.KR = e instanceof Error ? e.message : String(e);
      return e instanceof PartialResult ? e.hits : ([] as SymbolHit[]);
    }),
    hasHangul || isKrCode ? Promise.resolve([] as SymbolHit[]) : usSearch(q).catch((e) => ((errors.US = e.message), [] as SymbolHit[])),
  ]);
  // 영문 검색에서 미국 결과가 있으면, 국내 쪽 부분 실패 경고는 소음이라 숨김
  if (!hasHangul && !isKrCode && us.length > 0 && kr.length === 0) errors.KR = null;
  // 한글 검색이면 국내 먼저, 영문이면 미국 먼저
  const hits = hasHangul || isKrCode ? [...kr, ...us] : [...us, ...kr];
  return { hits: hits.slice(0, 15), errors };
}
