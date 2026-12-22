"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisWon, manwon } from "@/lib/format";
import { Dot } from "../ui";

export type BarDatum = { key: string; label: string; full?: string; value: number; color: string; group: string };

/** 세로 막대 (월 적립 구성 등). 막대 색 = 그룹(엔티티), 범례는 그룹 기준 */
export function ColumnChart({ data, height = 190 }: { data: BarDatum[]; height?: number }) {
  const groups = Array.from(new Map(data.map((d) => [d.group, d.color])).entries());
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 9.5 }} tickLine={false} axisLine={false} interval={0} angle={-35} textAnchor="end" height={34} />
            <YAxis tickFormatter={axisWon} tick={{ fill: "var(--muted)", fontSize: 10.5 }} tickLine={false} axisLine={false} width={44} />
            <Tooltip
              cursor={{ fill: "rgba(255,255,255,0.05)" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as BarDatum;
                return (
                  <div className="rounded-lg border border-line bg-surface-solid/95 px-3 py-2 text-xs shadow-2xl">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <Dot color={d.color} />
                      {d.full ?? d.label}
                    </p>
                    <p className="num mt-1">월 {manwon(d.value)}</p>
                    <p className="text-muted">{d.group}</p>
                  </div>
                );
              }}
            />
            <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={26}>
              {data.map((d) => (
                <Cell key={d.key} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap justify-end gap-3 text-[11px] text-fg-2">
        {groups.map(([g, c]) => (
          <span key={g} className="flex items-center gap-1.5">
            <Dot color={c} />
            {g}
          </span>
        ))}
      </div>
    </div>
  );
}
