"use client";

import { useEffect, useState } from "react";
import { usePortfolio, type SyncStatus } from "@/lib/store";
import { relTime } from "@/lib/quotes";
import { Dropdown } from "./Dropdown";

const LABEL: Record<SyncStatus, string> = {
  loading: "드라이브 연결 중",
  saved: "드라이브에 저장됨",
  pending: "저장 대기",
  saving: "저장 중…",
  offline: "오프라인 · 이 기기에 보관 중",
  error: "저장 실패",
  conflict: "충돌 확인 필요",
  reauth: "다시 로그인 필요",
};

const DOT: Record<SyncStatus, string> = {
  loading: "animate-pulse bg-neon-amber",
  saved: "bg-accent shadow-[0_0_6px_var(--accent)]",
  pending: "bg-neon-amber",
  saving: "animate-pulse bg-neon-amber",
  offline: "bg-fg-2",
  error: "bg-up",
  conflict: "bg-up",
  reauth: "bg-up",
};

function useTick() {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 60_000);
    return () => clearInterval(t);
  }, []);
}

/** 상단 바: 동기화 상태 + Google 계정 */
export function SyncMenu() {
  const { user, sync, syncNow } = usePortfolio();
  useTick();
  const bad = sync.status === "error" || sync.status === "conflict" || sync.status === "reauth";

  return (
    <Dropdown
      button={(toggle) => (
        <button onClick={toggle} className="flex items-center gap-2 rounded-md py-1 pl-1 pr-1.5 hover:bg-white/[0.06]" aria-label={`계정 · ${LABEL[sync.status]}`}>
          <span className="relative">
            <Avatar name={user.name} picture={user.picture} />
            <span className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-[#05061a] ${DOT[sync.status]}`} aria-hidden />
          </span>
          <span className="hidden text-left sm:block">
            <span className="block max-w-32 truncate text-sm font-bold leading-tight">{user.name}</span>
            <span className={`block text-[10.5px] leading-tight ${bad ? "text-up" : "text-muted"}`}>{LABEL[sync.status]}</span>
          </span>
        </button>
      )}
    >
      <div className="w-72 p-4 text-sm">
        <div className="flex items-center gap-3">
          <Avatar name={user.name} picture={user.picture} size="lg" />
          <div className="min-w-0">
            <p className="truncate font-bold">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-line bg-white/[0.03] p-3">
          <p className="flex items-center gap-2 font-semibold">
            <span className={`size-2 rounded-full ${DOT[sync.status]}`} aria-hidden />
            {LABEL[sync.status]}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-fg-2">
            {sync.message ??
              (sync.lastSyncedAt ? `마지막 저장 ${relTime(sync.lastSyncedAt)} · Google Drive의 LifePortfolio.json` : "Google Drive의 LifePortfolio.json에 저장돼요")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {sync.status !== "conflict" && (
              <button className="btn px-2.5 py-1 text-xs" onClick={syncNow} disabled={sync.status === "saving" || sync.status === "loading"}>
                {sync.status === "reauth" ? "다시 로그인" : sync.status === "saved" ? "새로고침" : "지금 저장"}
              </button>
            )}
            {sync.fileId && (
              <a className="btn px-2.5 py-1 text-xs" href={`https://drive.google.com/file/d/${sync.fileId}/view`} target="_blank" rel="noreferrer">
                드라이브에서 보기 ↗
              </a>
            )}
          </div>
        </div>

        <a href="/logout" className="mt-3 block rounded-md px-1 py-1.5 text-xs text-fg-2 hover:text-fg">
          로그아웃
        </a>
      </div>
    </Dropdown>
  );
}

/** 본문 위 안내: 충돌 · 재로그인 · 오프라인 */
export function SyncBanner() {
  const { sync, conflict, resolveConflict, portfolio, syncNow } = usePortfolio();

  if (conflict) {
    const remoteDate = conflict.remote.updatedAt || conflict.remoteTime.slice(0, 10);
    return (
      <div role="alert" className="mb-4 rounded-xl border border-up/40 bg-up/10 p-4 text-sm">
        <p className="font-bold text-up">다른 기기에서 드라이브 데이터가 바뀌었어요</p>
        <p className="mt-1 leading-relaxed text-fg-2">
          이 기기에도 아직 드라이브에 올리지 않은 변경이 있어요. 어느 쪽을 남길지 골라 주세요. 고르지 않은 쪽은 사라져요. 필요하면 먼저 월간 기록 → JSON
          내보내기로 이 기기 데이터를 백업하세요.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-primary px-3 py-1.5 text-xs" onClick={() => resolveConflict("remote")}>
            드라이브 버전 사용 ({remoteDate})
          </button>
          <button className="btn px-3 py-1.5 text-xs" onClick={() => confirm("드라이브 데이터를 이 기기 데이터로 덮어쓸까요?") && resolveConflict("local")}>
            이 기기 버전으로 덮어쓰기 ({portfolio.updatedAt || "수정일 없음"})
          </button>
        </div>
      </div>
    );
  }

  if (sync.status === "reauth") {
    return (
      <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-neon-amber/40 bg-neon-amber/10 p-3 text-sm">
        <p className="flex-1 text-neon-amber">
          Google 로그인이 만료돼서 드라이브에 저장하지 못하고 있어요. 변경 내용은 이 기기에 보관 중이에요.
        </p>
        <button className="btn px-3 py-1.5 text-xs" onClick={syncNow}>
          다시 로그인
        </button>
      </div>
    );
  }

  if (sync.status === "error" || sync.status === "offline") {
    return (
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white/[0.04] p-3 text-xs text-fg-2">
        <p className="flex-1">
          {sync.status === "offline" ? "인터넷에 연결되지 않아 드라이브에 저장하지 못했어요." : `드라이브 저장에 실패했어요. ${sync.message ?? ""}`} 변경 내용은 이
          기기에 보관하고 30초마다 다시 시도해요.
        </p>
        <button className="btn px-2.5 py-1 text-xs" onClick={syncNow}>
          다시 시도
        </button>
      </div>
    );
  }

  return null;
}

function Avatar({ name, picture, size = "sm" }: { name: string; picture?: string; size?: "sm" | "lg" }) {
  const [broken, setBroken] = useState(false);
  const cls = size === "lg" ? "size-10 text-base" : "size-7 text-xs";
  if (picture && !broken) {
    // Google 프로필 사진: 외부 이미지라 next/image 설정 없이 img 사용
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={picture} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className={`${cls} rounded-full object-cover`} />;
  }
  return (
    <span
      className={`${cls} grid place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#c4f4ff,#7ce7ff_45%,#6d5dfc)] font-black text-accent-ink shadow-[0_0_12px_rgba(124,231,255,0.5)]`}
      aria-hidden
    >
      {name.slice(0, 1)}
    </span>
  );
}
