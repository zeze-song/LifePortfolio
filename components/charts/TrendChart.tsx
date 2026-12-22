"use client";

import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisWon, manwon, monthLabel, signedPct, ymLong } from "@/lib/format";
import { Dot } from "../ui";

type Point = { month: string; savings: number; investing: number; principal: number; total: number; live?: boolean };

const axisProps = {
  stroke: "var(--muted)",
  tick: { fill: "var(--muted)", fontSize: 11 },
  tickLine: false,
  axisLine: false,
} as const;

function TipBox({ month, live, rows }: { month: string; live?: boolean; rows: { label: string; value: string; color?: string; bold?: boolean }[] }) {
  return (
    <div className="min-w-44 rounded-lg border border-line bg-surface-solid/95 px-3 py-2.5 text-xs shadow-2xl">
      <p className="mb-1.5 font-semibold text-fg">
        {ymLong(month)}
        {live && <span className="ml-1 font-normal text-muted">(현재값)</span>}
      </p>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-fg-2">
              {r.color && <Dot color={r.color} />}
              {r.label}
            </span>
            <span className={`num text-fg ${r.bold ? "" : "font-medium"}`}>{r.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 총자산 추이: 저축 + 투자 누적 영역 */
export function TotalTrendChart({ data, height = 260 }: { data: Point[]; height?: number }) {
  return (
    <div>
      <div className="mb-3 flex gap-4 text-xs text-fg-2" aria-hidden>
        <span className="flex items-center gap-1.5"><Dot color="var(--c-savings)" />저축</span>
        <span className="flex items-center gap-1.5"><Dot color="var(--c-growth)" />투자</span>
      </div>
      <div style={{ height }}>
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="gSav" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--c-savings)" stopOpacity={0.55} />
                <stop offset="100%" stopColor="var(--c-savings)" stopOpacity={0.05} />
              </linearGradient>
              <linearGradient id="gInv" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--c-growth)" stopOpacity={0.6} />
                <stop offset="100%" stopColor="var(--c-growth)" stopOpacity={0.08} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="month" tickFormatter={monthLabel} {...axisProps} minTickGap={16} />
            <YAxis tickFormatter={axisWon} {...axisProps} width={52} />
            <Tooltip
              cursor={{ stroke: "rgba(255,255,255,0.35)", strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as Point;
                return (
                  <TipBox
                    month={d.month}
                    live={d.live}
                    rows={[
                      { label: "총자산", value: manwon(d.total), bold: true },
                      { label: "저축", value: manwon(d.savings), color: "var(--c-savings)" },
                      { label: "투자", value: manwon(d.investing), color: "var(--c-growth)" },
                    ]}
                  />
                );
              }}
            />
            <Area type="monotone" dataKey="savings" stackId="a" stroke="var(--c-savings)" strokeWidth={2} fill="url(#gSav)" name="저축" />
            <Area type="monotone" dataKey="investing" stackId="a" stroke="var(--c-growth)" strokeWidth={2} fill="url(#gInv)" name="투자" activeDot={{ r: 5, fill: "var(--c-growth)", stroke: "#fff", strokeWidth: 2 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** 투자 평가액 vs 투자 원금 */
export function InvestTrendChart({ data, height = 240 }: { data: Point[]; height?: number }) {
  return (
    <div>
      <div className="mb-3 flex gap-4 text-xs text-fg-2" aria-hidden>
        <span className="flex items-center gap-1.5"><Dot color="var(--c-growth)" />평가액</span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-3 border-t-2 border-dashed border-fg-2" />
          투자 원금
        </span>
      </div>
      <div style={{ height }}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="month" tickFormatter={monthLabel} {...axisProps} minTickGap={16} />
            <YAxis tickFormatter={axisWon} {...axisProps} width={52} domain={["auto", "auto"]} />
            <Tooltip
              cursor={{ stroke: "rgba(255,255,255,0.35)", strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as Point;
                const ret = d.principal ? (d.investing / d.principal - 1) * 100 : 0;
                return (
                  <TipBox
                    month={d.month}
                    live={d.live}
                    rows={[
                      { label: "평가액", value: manwon(d.investing), color: "var(--c-growth)" },
                      { label: "원금", value: manwon(d.principal) },
                      { label: "수익률", value: signedPct(ret), bold: true },
                    ]}
                  />
                );
              }}
            />
            <Line type="monotone" dataKey="principal" stroke="var(--text-2)" strokeWidth={2} strokeDasharray="5 4" dot={false} name="원금" />
            <Line
              type="monotone"
              dataKey="investing"
              stroke="var(--c-growth)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2 }}
              name="평가액"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
