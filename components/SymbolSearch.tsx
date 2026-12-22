"use client";

import { useEffect, useRef, useState } from "react";
import type { SymbolHit } from "@/lib/quotes";

/** 종목 검색 자동완성: "삼성", "005930", "QQQ", "apple" → 후보 선택 */
export function SymbolSearch({
  onPick,
  autoFocus = false,
  placeholder = "종목 검색 (예: 삼성전자, 360750, QQQ, apple)",
}: {
  onPick: (hit: SymbolHit) => void;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SymbolHit[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const reqId = useRef(0);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 1) {
      setHits([]);
      setErrors([]);
      return;
    }
    const id = ++reqId.current;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/symbols?q=${encodeURIComponent(term)}`).then((x) => x.json());
        if (id !== reqId.current) return; // 늦게 온 이전 응답은 버림
        setHits(r.hits ?? []);
        setErrors([r.errors?.KR, r.errors?.US].filter(Boolean));
        setIdx(0);
      } catch {
        if (id === reqId.current) setErrors(["검색 서버에 연결하지 못했어요"]);
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const pick = (h: SymbolHit) => {
    onPick(h);
    setQ("");
    setHits([]);
    setOpen(false);
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-2 rounded-lg border border-accent/30 bg-accent/[0.05] px-3 py-2 focus-within:border-accent/70">
        <span className="text-accent" aria-hidden>
          ⌕
        </span>
        <input
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setIdx((i) => Math.min(hits.length - 1, i + 1));
            else if (e.key === "ArrowUp") setIdx((i) => Math.max(0, i - 1));
            else if (e.key === "Enter" && hits[idx]) {
              e.preventDefault();
              pick(hits[idx]);
            } else if (e.key === "Escape") setOpen(false);
          }}
          placeholder={placeholder}
          className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
          role="combobox"
          aria-expanded={open && hits.length > 0}
          aria-autocomplete="list"
          aria-label="종목 검색"
        />
        {loading && <span className="size-3 shrink-0 animate-spin rounded-full border-2 border-accent/30 border-t-accent" aria-hidden />}
      </div>

      {open && q.trim() && (hits.length > 0 || errors.length > 0 || !loading) && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-lg border border-line bg-surface-solid shadow-2xl">
          {hits.length > 0 ? (
            <ul role="listbox" className="max-h-72 overflow-y-auto py-1">
              {hits.map((h, i) => (
                <li key={`${h.market}:${h.code}`} role="option" aria-selected={i === idx}>
                  <button
                    type="button"
                    onMouseDown={() => pick(h)}
                    onMouseEnter={() => setIdx(i)}
                    className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm ${i === idx ? "bg-white/[0.07]" : ""}`}
                  >
                    <span className={`w-7 shrink-0 rounded px-1 py-px text-center text-[10px] font-bold ${h.market === "KR" ? "bg-violet/15 text-violet" : "bg-accent/15 text-accent"}`}>
                      {h.market === "KR" ? "국내" : "미국"}
                    </span>
                    <span className="num w-16 shrink-0 text-xs text-fg-2">{h.code}</span>
                    <span className="min-w-0 flex-1 truncate">{h.name}</span>
                    <span className="shrink-0 text-[11px] text-muted">{h.kind}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            !loading && <p className="px-3 py-3 text-xs text-muted">검색 결과가 없어요.</p>
          )}
          {errors.length > 0 && <p className="border-t border-line px-3 py-2 text-[11px] text-neon-amber">{errors.join(" · ")}</p>}
        </div>
      )}
    </div>
  );
}
