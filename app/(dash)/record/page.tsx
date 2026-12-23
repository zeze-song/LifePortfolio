"use client";

import { useEffect, useRef, useState } from "react";
import { usePortfolio } from "@/lib/store";
import { ACCOUNT_TYPES, currentMonth, currentSnapshot } from "@/lib/calc";
import { manwon, ymLong } from "@/lib/format";
import { Card } from "@/components/ui";
import type { AccountType, Holding, Installment, InvestAccount, Portfolio } from "@/lib/types";
import { AccountBadge } from "@/components/AccountBadge";
import { applyQuotes, fetchQuotes, guessAssetClass } from "@/lib/quotes";
import { SymbolSearch } from "@/components/SymbolSearch";
import { PriceFreshness } from "@/components/PriceFreshness";

const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export default function RecordPage() {
  const { portfolio, replace, saveSnapshot, reset, fx } = usePortfolio();
  const [draft, setDraft] = useState<Portfolio>(portfolio);
  const [month, setMonth] = useState(currentMonth());
  const [msg, setMsg] = useState("");
  const [quoteMsg, setQuoteMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [loadingQuotes, setLoadingQuotes] = useState(false);

  const loadQuotes = async () => {
    setLoadingQuotes(true);
    setQuoteMsg(null);
    try {
      const r = await fetchQuotes(draft.investing.holdings);
      let summary = { updated: 0, missing: [] as string[] };
      setDraft((d) => {
        const a = applyQuotes(d.investing.holdings, r);
        summary = { updated: a.updated, missing: a.missing };
        return { ...d, investing: { ...d.investing, holdings: a.holdings, priceMeta: a.meta } };
      });
      const parts = [`${summary.updated}개 종목 현재가 반영`];
      if (summary.missing.length) parts.push(`못 찾음: ${summary.missing.map((m) => m.split(":")[1]).join(", ")}`);
      const errs = [r.errors.KR, r.errors.US].filter(Boolean);
      if (errs.length) parts.push(errs.join(" · "));
      setQuoteMsg({ text: summary.updated ? `${parts.join(" · ")} — 저장을 눌러야 반영돼요` : parts.join(" · "), ok: summary.updated > 0 });
    } catch {
      setQuoteMsg({ text: "시세 서버에 연결하지 못했어요", ok: false });
    } finally {
      setLoadingQuotes(false);
    }
  };

  // 자동 시세 갱신이 끝나면, 사용자가 손대지 않은 종목의 현재가만 초안에 반영
  const prevPrices = useRef(new Map(portfolio.investing.holdings.map((h) => [h.id, h.currentPrice])));
  const fetchedAt = portfolio.investing.priceMeta?.fetchedAt;
  useEffect(() => {
    const prev = prevPrices.current;
    const fresh = new Map(portfolio.investing.holdings.map((h) => [h.id, h]));
    setDraft((d) => ({
      ...d,
      investing: {
        ...d.investing,
        priceMeta: portfolio.investing.priceMeta,
        holdings: d.investing.holdings.map((h) => {
          const f = fresh.get(h.id);
          if (!f || f.currentPrice === h.currentPrice || prev.get(h.id) !== h.currentPrice) return h;
          return { ...h, currentPrice: f.currentPrice, name: h.name === "새 종목" ? f.name : h.name };
        }),
      },
    }));
    prevPrices.current = new Map(portfolio.investing.holdings.map((h) => [h.id, h.currentPrice]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchedAt]);
  const fileRef = useRef<HTMLInputElement>(null);

  // 월별 기록(history)과 updatedAt은 초안이 아니라 저장소 값이 기준
  const strip = (x: Portfolio) => JSON.stringify({ ...x, history: [], updatedAt: "" });
  const dirty = strip(draft) !== strip(portfolio);
  const preview = currentSnapshot(draft, fx.rate, month);
  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(""), 2500);
  };

  const patch = (fn: (d: Portfolio) => Portfolio) => setDraft((d) => fn(structuredClone(d)));

  const commit = () => {
    replace({ ...draft, history: portfolio.history, updatedAt: new Date().toISOString().slice(0, 10) });
    saveSnapshot(month);
    flash(`${ymLong(month)} 기록을 저장했어요`);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(portfolio, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `portfolio-${currentMonth()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importJson = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      replace(data);
      setDraft(data);
      flash("불러오기 완료");
    } catch (e) {
      flash(e instanceof Error ? e.message : "불러오기 실패");
    }
  };

  const hist = [...portfolio.history].sort((a, b) => b.month.localeCompare(a.month));

  return (
    <div className="space-y-4">
      {/* 저장 바 */}
      <div className="card card-pad sticky top-[64px] z-[5] flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-fg-2">기록 월</span>
          <input type="month" className="input w-auto" value={month} onChange={(e) => setMonth(e.target.value)} />
        </label>
        <p className="text-sm text-fg-2">
          저축 <span className="num text-fg">{manwon(preview.savings)}</span> · 투자 <span className="num text-fg">{manwon(preview.investing)}</span>
        </p>
        <div className="ml-auto flex items-center gap-2">
          {msg && <span className="text-sm text-fg-2" role="status">{msg}</span>}
          {dirty && (
            <button className="btn" onClick={() => setDraft(portfolio)}>
              되돌리기
            </button>
          )}
          <button className="btn-primary" onClick={commit}>
            {portfolio.history.some((h) => h.month === month) ? "덮어써서 저장" : "이번 달 기록 저장"}
          </button>
        </div>
      </div>

      <Card title="기본 정보">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="이름" value={draft.profile.name} text onChange={(v) => patch((d) => ((d.profile.name = v), d))} />
          <Field label="세후 월 소득" value={draft.profile.monthlyIncome} onChange={(v) => patch((d) => ((d.profile.monthlyIncome = v), d))} />
          <Field label="월 생활비" value={draft.profile.monthlyExpense} onChange={(v) => patch((d) => ((d.profile.monthlyExpense = v), d))} />
        </div>
      </Card>

      <Card
        title="저축"
        action={
          <button
            className="btn"
            onClick={() =>
              patch((d) => {
                const today = new Date().toISOString().slice(0, 10);
                d.savings.installments.push({ id: uid("ins"), name: "새 적금", bank: "", monthly: 0, balance: 0, rate: 3, startDate: today, maturityDate: today });
                return d;
              })
            }
          >
            + 적금 추가
          </button>
        }
      >
        <div className="space-y-3">
          {draft.savings.installments.map((it, idx) => (
            <Row key={it.id} onRemove={() => patch((d) => ((d.savings.installments = d.savings.installments.filter((x) => x.id !== it.id)), d))}>
              <InstallmentFields
                value={it}
                onChange={(next) =>
                  patch((d) => {
                    d.savings.installments[idx] = next;
                    return d;
                  })
                }
              />
            </Row>
          ))}

          <Row title="비상금">
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="통장 이름" text value={draft.savings.emergency.name} onChange={(v) => patch((d) => ((d.savings.emergency.name = v), d))} />
              <Field label="잔액" value={draft.savings.emergency.balance} onChange={(v) => patch((d) => ((d.savings.emergency.balance = v), d))} />
              <Field label="금리 %" value={draft.savings.emergency.rate} decimal onChange={(v) => patch((d) => ((d.savings.emergency.rate = v), d))} />
              <Field label="목표 (개월치)" value={draft.savings.emergency.targetMonths} onChange={(v) => patch((d) => ((d.savings.emergency.targetMonths = v), d))} />
            </div>
          </Row>

          <Row title="주택청약">
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="잔액" value={draft.savings.subscription.balance} onChange={(v) => patch((d) => ((d.savings.subscription.balance = v), d))} />
              <Field label="납입 회차" value={draft.savings.subscription.paidCount} onChange={(v) => patch((d) => ((d.savings.subscription.paidCount = v), d))} />
              <Field label="월 납입" value={draft.savings.subscription.monthly} onChange={(v) => patch((d) => ((d.savings.subscription.monthly = v), d))} />
              <Field label="가입일" text type="date" value={draft.savings.subscription.startDate} onChange={(v) => patch((d) => ((d.savings.subscription.startDate = v), d))} />
            </div>
          </Row>
        </div>
      </Card>

      <Card
        title="투자 계좌"
        id="investing"
        className="scroll-mt-20"
        action={
          <div className="flex flex-wrap justify-end gap-1.5">
            {ACCOUNT_TYPES.map((t) => (
              <button
                key={t}
                className="btn px-2.5 py-1.5 text-xs"
                onClick={() =>
                  patch((d) => {
                    d.investing.accounts.push({
                      id: uid("acc"),
                      type: t,
                      name: t === "일반" ? "일반 위탁계좌" : t === "CMA" ? "CMA" : t === "연금저축" ? "연금저축펀드" : t === "IRP" ? "개인형 IRP" : "ISA 중개형",
                      broker: "",
                      cash: 0,
                      cashRate: 0,
                      yearContribution: 0,
                    });
                    return d;
                  })
                }
              >
                + {t}
              </button>
            ))}
          </div>
        }
      >
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <Field
            label="달러 평균 매입 환율"
            decimal
            value={draft.investing.avgBuyRate}
            onChange={(v) => patch((d) => ((d.investing.avgBuyRate = v), d))}
          />
          <p className="self-end pb-2 text-xs text-muted sm:col-span-2">
            저장 시 현재 환율({fx.rate.toFixed(1)}, {fx.live ? "실시간" : "기록값"})이 함께 기록돼요. 미국 종목 가격은 USD로 입력. 평균 매입 환율을 비워두면(0) 현재 환율로 계산해요.
          </p>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-accent/25 bg-accent/[0.04] px-3 py-2.5">
          <button className="btn-primary px-3 py-2 text-xs" onClick={loadQuotes} disabled={loadingQuotes}>
            {loadingQuotes ? "불러오는 중…" : "현재가 지금 불러오기"}
          </button>
          <p className={`min-w-0 flex-1 text-xs ${quoteMsg ? (quoteMsg.ok ? "text-fg" : "text-neon-amber") : "text-muted"}`} role="status">
            {quoteMsg?.text ?? "현재가는 앱을 열면 자동으로 채워져요 (미국: 현재가 · 국내: 최근 거래일 종가). 종목은 아래 검색으로 추가하세요."}
          </p>
          <PriceFreshness />
        </div>

        <div className="space-y-4">
          {draft.investing.accounts.map((acc) => {
            const holdings = draft.investing.holdings.filter((h) => h.accountId === acc.id);
            const setAcc = <K extends keyof InvestAccount>(k: K, v: InvestAccount[K]) =>
              patch((d) => {
                const a = d.investing.accounts.find((x) => x.id === acc.id);
                if (a) a[k] = v;
                return d;
              });
            return (
              <div key={acc.id} className="rounded-xl border border-accent/25 bg-accent/[0.03] p-3 sm:p-4">
                <div className="mb-3 flex items-center gap-2">
                  <AccountBadge type={acc.type} />
                  <p className="font-bold">{acc.name || "이름 없는 계좌"}</p>
                  <span className="text-xs text-muted">종목 {holdings.length}개</span>
                  <button
                    className="ml-auto text-xs text-muted hover:text-up"
                    onClick={() => {
                      if (!confirm(`'${acc.name}' 계좌를 삭제할까요?${holdings.length ? ` 안의 종목 ${holdings.length}개도 함께 삭제돼요.` : ""} (저장해야 반영돼요)`)) return;
                      patch((d) => {
                        d.investing.accounts = d.investing.accounts.filter((x) => x.id !== acc.id);
                        d.investing.holdings = d.investing.holdings.filter((h) => h.accountId !== acc.id);
                        return d;
                      });
                    }}
                  >
                    계좌 삭제
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <label className="block">
                    <span className="label">유형</span>
                    <select className="input mt-1" value={acc.type} onChange={(e) => setAcc("type", e.target.value as AccountType)}>
                      {ACCOUNT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Field label="계좌 이름" text value={acc.name} onChange={(v) => setAcc("name", v)} />
                  <Field label="증권사" text value={acc.broker} onChange={(v) => setAcc("broker", v)} />
                  <Field label={acc.type === "CMA" ? "CMA 잔액" : "예수금"} value={acc.cash} onChange={(v) => setAcc("cash", v)} />
                  <Field label="이율 %" decimal value={acc.cashRate} onChange={(v) => setAcc("cashRate", v)} />
                  {acc.type === "IRP" || acc.type === "ISA" || acc.type === "연금저축" ? (
                    <Field label="올해 납입액" value={acc.yearContribution} onChange={(v) => setAcc("yearContribution", v)} />
                  ) : (
                    <div />
                  )}
                </div>

                {acc.type !== "CMA" && (
                  <div className="mt-3 space-y-2.5">
                    {holdings.map((h) => (
                      <Row key={h.id} onRemove={() => patch((d) => ((d.investing.holdings = d.investing.holdings.filter((x) => x.id !== h.id)), d))}>
                        <HoldingFields
                          value={h}
                          accounts={draft.investing.accounts}
                          onChange={(next) =>
                            patch((d) => {
                              const i = d.investing.holdings.findIndex((x) => x.id === h.id);
                              d.investing.holdings[i] = next;
                              return d;
                            })
                          }
                        />
                        {(acc.type === "IRP" || acc.type === "ISA" || acc.type === "연금저축") && h.market === "US" && (
                          <p className="mt-2 text-[11px] text-neon-amber">
                            ⚠ {acc.type} 계좌에서는 해외 상장 종목을 직접 살 수 없어요. 국내 상장 해외 ETF(예: TIGER 미국S&P500)로 등록하세요.
                          </p>
                        )}
                      </Row>
                    ))}
                    <button
                      className="btn w-full border-dashed py-2 text-xs"
                      onClick={() =>
                        patch((d) => {
                          d.investing.holdings.push({
                            id: uid("h"),
                            accountId: acc.id,
                            ticker: "",
                            name: "새 종목",
                            market: acc.type === "일반" ? "US" : "KR",
                            assetClass: "growth",
                            quantity: 0,
                            avgPrice: 0,
                            currentPrice: 0,
                            monthlyContribution: 0,
                          });
                          return d;
                        })
                      }
                    >
                      + {acc.name || acc.type}에 종목 추가
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          {draft.investing.accounts.length === 0 && <p className="text-sm text-muted">오른쪽 위 버튼으로 IRP · ISA · 연금저축 · CMA 계좌를 추가하세요.</p>}
        </div>
      </Card>

      <Card title="집 계획">
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="목표 지역/형태" text value={draft.home.region} onChange={(v) => patch((d) => ((d.home.region = v), d))} />
          <Field label="목표 금액" value={draft.home.targetPrice} onChange={(v) => patch((d) => ((d.home.targetPrice = v), d))} />
          <Field label="목표 시점" text type="month" value={draft.home.targetDate} onChange={(v) => patch((d) => ((d.home.targetDate = v), d))} />
          <Field label="그 밖의 주거 전용 자금" value={draft.home.extraSeed} onChange={(v) => patch((d) => ((d.home.extraSeed = v), d))} />
        </div>
        <fieldset className="mt-4">
          <legend className="label mb-2">주거 시드로 셀 계좌</legend>
          <div className="flex flex-wrap gap-2">
            {[...draft.savings.installments.map((i) => ({ id: i.id, name: i.name })), { id: "housing-sub", name: draft.savings.subscription.name }].map((a) => {
              const on = draft.home.seedAccountIds.includes(a.id);
              return (
                <label key={a.id} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-sm ${on ? "border-fg/40 bg-surface-2" : "border-line"}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      patch((d) => {
                        d.home.seedAccountIds = on ? d.home.seedAccountIds.filter((x) => x !== a.id) : [...d.home.seedAccountIds, a.id];
                        return d;
                      })
                    }
                  />
                  {a.name}
                </label>
              );
            })}
          </div>
        </fieldset>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="월별 기록" action={<span className="text-xs text-muted">{hist.length}개월</span>}>
          {hist.length === 0 ? (
            <p className="text-sm text-muted">아직 기록이 없어요.</p>
          ) : (
            <div className="max-h-80 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-surface text-left text-xs text-muted">
                  <tr>
                    <th className="py-2 font-medium">월</th>
                    <th className="py-2 text-right font-medium">저축</th>
                    <th className="py-2 text-right font-medium">투자</th>
                    <th className="py-2 text-right font-medium">합계</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {hist.map((h) => (
                    <tr key={h.month} className="border-t border-line">
                      <td className="num py-2">{h.month}</td>
                      <td className="num py-2 text-right font-medium">{manwon(h.savings, { unit: false })}</td>
                      <td className="num py-2 text-right font-medium">{manwon(h.investing, { unit: false })}</td>
                      <td className="num py-2 text-right">{manwon(h.savings + h.investing, { unit: false })}</td>
                      <td className="py-2 text-right">
                        <button
                          className="text-xs text-muted hover:text-up"
                          aria-label={`${h.month} 기록 삭제`}
                          onClick={() => {
                            if (!confirm(`${h.month} 기록을 삭제할까요?`)) return;
                            replace({ ...portfolio, history: portfolio.history.filter((x) => x.month !== h.month) });
                          }}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="데이터 관리" id="data" className="scroll-mt-20">
          <p className="text-sm leading-relaxed text-fg-2">
            데이터는 로그인한 Google 계정의 드라이브에 <code className="rounded bg-surface-2 px-1">LifePortfolio.json</code>으로 자동 저장돼요. 같은 계정으로 로그인하면 어느
            기기에서든 같은 데이터를 볼 수 있어요. JSON 내보내기로 따로 백업해 둘 수도 있어요.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn" onClick={exportJson}>
              JSON 내보내기
            </button>
            <button className="btn" onClick={() => fileRef.current?.click()}>
              JSON 불러오기
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
            <button
              className="btn text-up"
              onClick={() => {
                if (!confirm("입력한 모든 데이터와 월별 기록을 지울까요? Google Drive의 파일도 빈 데이터로 바뀌어요. 되돌릴 수 없어요.")) return;
                reset().finally(() => location.reload());
              }}
            >
              전체 초기화
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}

// ── 입력 부품 ───────────────────────────────

function Row({ title, onRemove, children }: { title?: string; onRemove?: () => void; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line p-3">
      {(title || onRemove) && (
        <div className="mb-2 flex items-center justify-between">
          {title && <p className="text-sm font-semibold">{title}</p>}
          {onRemove && (
            <button
              className="ml-auto text-xs text-muted hover:text-up"
              onClick={() => confirm("삭제할까요? (저장해야 반영돼요)") && onRemove()}
            >
              삭제
            </button>
          )}
        </div>
      )}
      {children}
    </div>
  );
}

type FieldProps =
  | { label: string; value: string; text: true; type?: string; onChange: (v: string) => void; decimal?: never }
  | { label: string; value: number; text?: false; type?: never; decimal?: boolean; onChange: (v: number) => void };

function Field(props: FieldProps) {
  const { label } = props;
  if (props.text) {
    return (
      <label className="block">
        <span className="label">{label}</span>
        <input className="input mt-1" type={props.type ?? "text"} value={props.value} onChange={(e) => props.onChange(e.target.value)} />
      </label>
    );
  }
  return <NumberField label={label} value={props.value} decimal={props.decimal} onChange={props.onChange} />;
}

/** 금액 입력: 천 단위 콤마 표시, 숫자만 저장 */
function NumberField({ label, value, decimal, onChange }: { label: string; value: number; decimal?: boolean; onChange: (v: number) => void }) {
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState("");
  const display = focused ? text : decimal ? String(value) : value.toLocaleString("ko-KR");
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input
        className="input num mt-1 text-right font-medium"
        inputMode={decimal ? "decimal" : "numeric"}
        value={display}
        onFocus={() => {
          setFocused(true);
          setText(String(value));
        }}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^\d.]/g, "");
          setText(raw);
          const n = decimal ? parseFloat(raw) : parseInt(raw.replace(/\./g, ""), 10);
          onChange(Number.isFinite(n) ? n : 0);
        }}
      />
    </label>
  );
}

function InstallmentFields({ value: v, onChange }: { value: Installment; onChange: (v: Installment) => void }) {
  const set = <K extends keyof Installment>(k: K, x: Installment[K]) => onChange({ ...v, [k]: x });
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Field label="상품명" text value={v.name} onChange={(x) => set("name", x)} />
      <Field label="은행" text value={v.bank} onChange={(x) => set("bank", x)} />
      <Field label="현재 잔액" value={v.balance} onChange={(x) => set("balance", x)} />
      <Field label="월 납입" value={v.monthly} onChange={(x) => set("monthly", x)} />
      <Field label="금리 %" decimal value={v.rate} onChange={(x) => set("rate", x)} />
      <Field label="가입일" text type="date" value={v.startDate} onChange={(x) => set("startDate", x)} />
      <Field label="만기일" text type="date" value={v.maturityDate} onChange={(x) => set("maturityDate", x)} />
    </div>
  );
}

function HoldingFields({ value: v, accounts, onChange }: { value: Holding; accounts: InvestAccount[]; onChange: (v: Holding) => void }) {
  const set = <K extends keyof Holding>(k: K, x: Holding[K]) => onChange({ ...v, [k]: x });
  const unit = v.market === "US" ? "USD" : "원";
  const isNew = !v.ticker.trim();
  const [priceNote, setPriceNote] = useState<string | null>(null);

  const onPick = async (hit: { market: "KR" | "US"; code: string; name: string; kind: string }) => {
    const picked: Holding = { ...v, ticker: hit.code, name: hit.name, market: hit.market, assetClass: guessAssetClass(hit.name, hit.code) };
    onChange(picked);
    setPriceNote("현재가 불러오는 중…");
    try {
      const r = await fetchQuotes([picked]);
      const q = r.quotes[`${hit.market}:${hit.code}`];
      if (q) {
        onChange({ ...picked, currentPrice: q.price, avgPrice: picked.avgPrice || q.price });
        setPriceNote(null);
      } else setPriceNote(r.errors[hit.market] ?? "현재가를 찾지 못했어요. 직접 입력하세요.");
    } catch {
      setPriceNote("현재가를 불러오지 못했어요. 직접 입력하세요.");
    }
  };

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-10">
      <div className="col-span-2 sm:col-span-4 lg:col-span-10">
        <SymbolSearch
          onPick={onPick}
          autoFocus={isNew}
          placeholder={isNew ? "종목 검색 (예: 삼성전자, 360750, QQQ, apple)" : `다른 종목으로 바꾸기 — 지금: ${v.name} (${v.ticker})`}
        />
        {priceNote && <p className="mt-1 text-[11px] text-neon-amber">{priceNote}</p>}
      </div>
      <Field label="티커/코드" text value={v.ticker} onChange={(x) => set("ticker", x)} />
      <Field label="이름" text value={v.name} onChange={(x) => set("name", x)} />
      <label className="block">
        <span className="label">시장</span>
        <select className="input mt-1" value={v.market} onChange={(e) => set("market", e.target.value as Holding["market"])}>
          <option value="US">미국</option>
          <option value="KR">국내</option>
        </select>
      </label>
      <label className="block">
        <span className="label">자산군</span>
        <select className="input mt-1" value={v.assetClass} onChange={(e) => set("assetClass", e.target.value as Holding["assetClass"])}>
          <option value="growth">성장</option>
          <option value="dividend">배당</option>
          <option value="safe">안전</option>
        </select>
      </label>
      <Field label="수량" decimal value={v.quantity} onChange={(x) => set("quantity", x)} />
      <Field label={`평단 (${unit})`} decimal value={v.avgPrice} onChange={(x) => set("avgPrice", x)} />
      <Field label={`현재가 (${unit})`} decimal value={v.currentPrice} onChange={(x) => set("currentPrice", x)} />
      <Field label="월 적립 (원)" value={v.monthlyContribution} onChange={(x) => set("monthlyContribution", x)} />
      <label className="col-span-2 block sm:col-span-4 lg:col-span-2">
        <span className="label">계좌 (이동)</span>
        <select className="input mt-1" value={v.accountId} onChange={(e) => set("accountId", e.target.value)}>
          {accounts
            .filter((a) => a.type !== "CMA")
            .map((a) => (
              <option key={a.id} value={a.id}>
                [{a.type}] {a.name}
              </option>
            ))}
        </select>
      </label>
    </div>
  );
}
