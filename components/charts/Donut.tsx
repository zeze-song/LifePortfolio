"use client";

import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { manwon, pct } from "@/lib/format";
import { Dot } from "../ui";

export type Slice = { key: string; label: string; value: number; color: string; note?: string };

/** 도넛 + 옆 범례(값·비중 직접 표기). 범례/조각에 마우스를 올리면 중앙 값이 바뀜 */
export function Donut({ data, centerLabel = "합계", size = 180 }: { data: Slice[]; centerLabel?: string; size?: number }) {
  const [active, setActive] = useState<string | null>(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  const cur = data.find((d) => d.key === active);
  const visible = data.filter((d) => d.value > 0);

  return (
    <div className="@container">
      <div className="flex flex-col items-center gap-5 @[27rem]:flex-row">
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <ResponsiveContainer>
            <PieChart>
              <Pie
                data={visible}
                dataKey="value"
                nameKey="label"
                innerRadius="68%"
                outerRadius="100%"
                paddingAngle={visible.length > 1 ? 1.5 : 0}
                cornerRadius={4}
                stroke="var(--surface-solid)"
                strokeWidth={2}
                startAngle={90}
                endAngle={-270}
                isAnimationActive={false}
                onMouseEnter={(_, i) => setActive(visible[i].key)}
                onMouseLeave={() => setActive(null)}
              >
                {visible.map((d) => (
                  <Cell key={d.key} fill={d.color} opacity={active && active !== d.key ? 0.35 : 1} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="text-[11px] text-muted">{cur ? cur.label : centerLabel}</p>
              <p className="num text-lg">{manwon(cur ? cur.value : total)}</p>
              {cur && <p className="text-[11px] text-fg-2">{pct((cur.value / total) * 100)}</p>}
            </div>
          </div>
        </div>

        <ul className="w-full min-w-0 flex-1 space-y-1">
          {data.map((d) => (
            <li
              key={d.key}
              onMouseEnter={() => setActive(d.key)}
              onMouseLeave={() => setActive(null)}
              className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition ${active === d.key ? "bg-surface-2" : ""}`}
            >
              <Dot color={d.color} />
              <span className="min-w-0 flex-1 truncate text-fg-2">
                {d.label}
                {d.note && <span className="ml-1 text-xs text-muted">{d.note}</span>}
              </span>
              <span className="num text-fg">{total ? pct((d.value / total) * 100) : "0%"}</span>
              <span className="num min-w-16 text-right text-xs font-medium whitespace-nowrap text-muted">{manwon(d.value)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
