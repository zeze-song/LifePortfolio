import Link from "next/link";

/** 데이터가 없을 때 보여주는 안내 (행성 + 궤도 일러스트) */
export function EmptyState({
  title,
  desc,
  href,
  cta,
  compact = false,
}: {
  title: string;
  desc?: string;
  href?: string;
  cta?: string;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? "gap-2 py-6" : "gap-3 py-10"}`}>
      <OrbitIllustration size={compact ? 56 : 84} />
      <p className={`font-bold ${compact ? "text-sm" : "text-base"}`}>{title}</p>
      {desc && <p className="max-w-sm text-xs leading-relaxed text-fg-2">{desc}</p>}
      {href && cta && (
        <Link href={href} className={compact ? "text-xs font-semibold text-accent" : "btn-primary mt-1"}>
          {cta}
        </Link>
      )}
    </div>
  );
}

export function OrbitIllustration({ size = 84 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className="overflow-visible">
      <defs>
        <radialGradient id="eg-planet" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#c4b5fd" />
          <stop offset=".55" stopColor="#6d5dfc" />
          <stop offset="1" stopColor="#1e1b4b" />
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="52" rx="46" ry="14" fill="none" stroke="var(--accent)" strokeOpacity=".35" strokeWidth="1.2" transform="rotate(-18 50 52)" />
      <circle cx="50" cy="50" r="22" fill="url(#eg-planet)" />
      <g transform="rotate(-18 50 52)">
        <circle r="3.2" fill="var(--accent)">
          <animateMotion dur="7s" repeatCount="indefinite" path="M96,52 a46,14 0 1,1 -92,0 a46,14 0 1,1 92,0" />
        </circle>
      </g>
      <circle cx="18" cy="18" r="1.2" fill="#fff" opacity=".8" />
      <circle cx="86" cy="14" r="0.9" fill="#fff" opacity=".6" />
      <circle cx="12" cy="84" r="1" fill="#fff" opacity=".7" />
    </svg>
  );
}
