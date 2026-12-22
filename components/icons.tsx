// 간단한 라인 아이콘 (stroke = currentColor)
type P = { className?: string };
const base = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, viewBox: "0 0 24 24" };

export const IconDashboard = ({ className = "size-4" }: P) => (
  <svg {...base} className={className} aria-hidden>
    <rect x="3" y="3" width="7" height="9" rx="1.5" />
    <rect x="14" y="3" width="7" height="5" rx="1.5" />
    <rect x="14" y="12" width="7" height="9" rx="1.5" />
    <rect x="3" y="16" width="7" height="5" rx="1.5" />
  </svg>
);
export const IconPiggy = ({ className = "size-4" }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M5 11a7 6 0 0 1 12.5-3.5L21 7l-1 4 1 2-2 .5A7 6 0 0 1 15 17v3h-3v-2h-2v2H7v-3.5A6 6 0 0 1 5 11z" />
    <circle cx="15.5" cy="10.5" r=".6" fill="currentColor" />
  </svg>
);
export const IconChart = ({ className = "size-4" }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M3 20h18" />
    <path d="M5 16l4-5 4 3 6-8" />
    <path d="M15 6h4v4" />
  </svg>
);
export const IconHouse = ({ className = "size-4" }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M3 11l9-7 9 7" />
    <path d="M5 10v10h14V10" />
    <path d="M10 20v-6h4v6" />
  </svg>
);
export const IconEdit = ({ className = "size-4" }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M4 20h4L19 9l-4-4L4 16v4z" />
    <path d="M13.5 6.5l4 4" />
  </svg>
);
export const IconDownload = ({ className = "size-4" }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M12 4v11" />
    <path d="M7 10l5 5 5-5" />
    <path d="M4 20h16" />
  </svg>
);
export const IconLogout = ({ className = "size-4" }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
    <path d="M10 17l-5-5 5-5" />
    <path d="M5 12h11" />
  </svg>
);
export const IconBell = ({ className = "size-5" }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M6 9a6 6 0 1 1 12 0c0 6 2 7 2 7H4s2-1 2-7" />
    <path d="M10 20a2 2 0 0 0 4 0" />
  </svg>
);
export const IconSearch = ({ className = "size-4" }: P) => (
  <svg {...base} className={className} aria-hidden>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);
export const IconMenu = ({ className = "size-5" }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);
export const IconDollar = ({ className = "size-4" }: P) => (
  <svg {...base} className={className} aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2" />
  </svg>
);
export const IconMore = ({ className = "size-4" }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M5 8h14M5 12h14M5 16h14" />
  </svg>
);
export const IconChevron = ({ className = "size-3.5" }: P) => (
  <svg {...base} className={className} aria-hidden>
    <path d="M9 6l6 6-6 6" />
  </svg>
);
