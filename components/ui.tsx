import type { ReactNode } from "react";
import { IconMore } from "./icons";

export function Card({
  title,
  action,
  children,
  className = "",
  id,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`card card-pad ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && (
            <h2 className="card-title flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-accent shadow-[0_0_8px_2px_var(--accent)]" aria-hidden />
              {title}
            </h2>
          )}
          {action ?? <IconMore className="size-4 text-muted" />}
        </div>
      )}
      {children}
    </section>
  );
}

/** 0~1 진행 막대. 데이터 끝은 둥글게, 트랙은 은은하게 */
export function Progress({ value, color = "var(--accent)", height = 8, label }: { value: number; color?: string; height?: number; label?: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div
      className="w-full overflow-hidden rounded-full bg-white/[0.07]"
      style={{ height }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      aria-label={label}
    >
      <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${v * 100}%`, background: color }} />
    </div>
  );
}

/** 원형 게이지 (D-Day 등) */
export function Ring({ value, size = 76, stroke = 8, color = "var(--c-savings)", children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${c * v} ${c}`}
          className="transition-[stroke-dasharray] duration-700"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-tight">{children}</div>
    </div>
  );
}

/** 등락 표기 (한국식: 상승 빨강 ▲ / 하락 파랑 ▼) — 색 + 기호 */
export function Delta({ value, children, className = "" }: { value: number; children: ReactNode; className?: string }) {
  const up = value > 0;
  const flat = value === 0;
  return (
    <span className={`num inline-flex items-center gap-0.5 ${flat ? "text-muted" : up ? "text-up" : "text-down"} ${className}`}>
      {!flat && (
        <span aria-hidden className="text-[0.75em]">
          {up ? "▲" : "▼"}
        </span>
      )}
      <span className="sr-only">{flat ? "변동 없음" : up ? "상승" : "하락"}</span>
      {children}
    </span>
  );
}

export function Dot({ color }: { color: string }) {
  return <span className="inline-block size-2.5 shrink-0 rounded-[3px]" style={{ background: color }} aria-hidden />;
}

export function Stat({ label, value, sub }: { label: ReactNode; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="label">{label}</p>
      <p className="num mt-1 truncate text-lg text-fg">{value}</p>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}
