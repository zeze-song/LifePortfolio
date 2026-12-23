import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SpaceBackdrop } from "@/components/SpaceBackdrop";
import { OrbitIllustration } from "@/components/EmptyState";
import { SESSION_COOKIE, readSession, safeNext } from "@/lib/session";

export const metadata = { title: "로그인" };

const ERRORS: Record<string, { tone: "error" | "warn"; text: string }> = {
  config: { tone: "warn", text: "서버에 Google 로그인이 설정되지 않았어요. 환경변수 GOOGLE_CLIENT_ID · GOOGLE_CLIENT_SECRET · SESSION_SECRET을 확인하세요." },
  scope: { tone: "error", text: "데이터를 저장하려면 Google Drive 권한이 필요해요. 다시 로그인해서 드라이브 항목을 체크해 주세요." },
  denied: { tone: "error", text: "이 Google 계정은 사용할 수 없어요." },
  cancelled: { tone: "warn", text: "로그인을 취소했어요." },
  state: { tone: "error", text: "로그인 요청이 만료됐어요. 다시 시도해 주세요." },
  failed: { tone: "error", text: "Google 로그인에 실패했어요. 잠시 후 다시 시도해 주세요." },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string; bye?: string }> }) {
  const { error, next, bye } = await searchParams;
  const target = safeNext(next);
  // 이미 로그인돼 있으면 바로 대시보드로
  if (await readSession((await cookies()).get(SESSION_COOKIE)?.value)) redirect(target);

  const err = error ? (ERRORS[error] ?? ERRORS.failed) : null;
  const href = `/auth/google${target !== "/" ? `?next=${encodeURIComponent(target)}` : ""}`;

  return (
    <main className="relative grid min-h-dvh place-items-center px-4 py-10">
      <SpaceBackdrop />

      <div className="relative z-[1] w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <OrbitIllustration size={96} />
          <p className="font-brand mt-4 text-xl font-extrabold tracking-[0.14em]">
            LIFE <span className="text-gradient">PORTFOLIO</span>
          </p>
          <p className="mt-2 text-sm text-fg-2">저축 · 투자 · 내 집 마련 컨트롤 타워</p>
        </div>

        <section className="rounded-2xl bg-gradient-to-br from-accent/60 via-violet/30 to-[#ff7ad9]/30 p-[1.5px] shadow-[0_0_60px_-18px_var(--accent)]">
          <div className="space-y-5 rounded-[15px] bg-surface-solid/80 p-6 backdrop-blur-xl sm:p-7">
            <div>
              <h1 className="font-display text-lg font-bold">로그인</h1>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Google 계정으로 로그인하면 데이터가 내 Google Drive의 <code className="rounded bg-surface-2 px-1">LifePortfolio.json</code>에 저장돼요. 어느 기기에서든 같은 데이터를 볼 수 있어요.
              </p>
            </div>

            {bye && !err && <p className="rounded-lg border border-line bg-white/[0.04] px-3 py-2 text-sm text-fg-2">로그아웃했어요.</p>}
            {err && (
              <p
                role="alert"
                className={`rounded-lg border px-3 py-2 text-sm ${
                  err.tone === "error" ? "border-up/40 bg-up/10 text-up" : "border-neon-amber/40 bg-neon-amber/10 text-neon-amber"
                }`}
              >
                {err.text}
              </p>
            )}

            {/* 페이지 이동(리디렉션)이 필요해서 Link 대신 a */}
            <a
              href={href}
              className="flex w-full items-center justify-center gap-3 rounded-lg bg-white px-4 py-3 text-[15px] font-semibold text-[#1f1f1f] shadow transition hover:bg-[#f2f2f2]"
            >
              <GoogleLogo />
              Google로 계속하기
            </a>

            <ul className="space-y-1 text-[11.5px] leading-relaxed text-muted">
              <li>· 앱은 자기가 만든 파일만 볼 수 있어요. 다른 드라이브 파일에는 접근하지 않아요.</li>
              <li>· 서버에는 데이터를 저장하지 않아요.</li>
            </ul>
          </div>
        </section>

        <p className="mt-6 text-center text-[11px] text-muted">로그인 상태는 이 기기에서 30일간 유지돼요.</p>
      </div>
    </main>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
