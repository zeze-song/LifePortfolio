"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function Dropdown({ button, children }: { button: (toggle: () => void) => React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      {button(() => setOpen((o) => !o))}
      {open && <div className="absolute right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-line bg-surface-solid shadow-2xl">{children}</div>}
    </div>
  );
}
