"use client";

import Link from "next/link";
import { OrbitIllustration } from "./EmptyState";

const STEPS = [
  { n: 1, title: "기본 정보", desc: "세후 월 소득과 월 생활비", href: "/record" },
  { n: 2, title: "저축", desc: "적금 · 비상금 · 주택청약", href: "/record" },
  { n: 3, title: "투자 계좌", desc: "IRP · ISA · 연금저축 · CMA와 보유 종목", href: "/record#investing" },
  { n: 4, title: "내 집 목표", desc: "목표 금액과 대출 조건", href: "/home" },
];

/** 데이터가 하나도 없을 때의 대시보드 */
export function Welcome() {
  return (
    <div className="space-y-4">
      <section className="card relative overflow-hidden px-6 py-10 text-center sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-[radial-gradient(circle_at_35%_30%,#a78bfa55,transparent_65%)]" aria-hidden />
        <div className="mx-auto flex max-w-lg flex-col items-center">
          <OrbitIllustration size={120} />
          <h2 className="font-display mt-6 text-2xl font-bold sm:text-3xl">
            나만의 재무 우주를 <span className="text-gradient">시작해볼까요?</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-fg-2">
            아직 입력된 데이터가 없어요. 월간 기록에서 저축·투자·집 정보를 입력하고 저장하면
            <br className="hidden sm:block" />
            총자산 궤도와 목표 달성률이 이곳에 그려져요.
          </p>
          <Link href="/record" className="btn-primary mt-6 px-6 py-3">
            첫 기록 시작하기 →
          </Link>
        </div>
      </section>

      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((s) => (
          <li key={s.n}>
            <Link href={s.href} className="card card-pad group flex h-full items-start gap-3 transition hover:border-accent/40">
              <span className="font-display grid size-9 shrink-0 place-items-center rounded-full border border-accent/40 bg-accent/10 text-sm font-bold text-accent">
                {s.n}
              </span>
              <span className="min-w-0">
                <span className="block font-bold">{s.title}</span>
                <span className="mt-0.5 block text-xs text-fg-2">{s.desc}</span>
              </span>
              <span className="ml-auto text-muted transition group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden>
                →
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
