import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SpaceBackdrop } from "@/components/SpaceBackdrop";
import { OrbitIllustration } from "@/components/EmptyState";
import { AUTH_COOKIE, credentials, isValidSession, safeEqual, sessionToken } from "@/lib/auth";

export const metadata = { title: "로그인" };

function safeNext(next: unknown) {
  const n = String(next ?? "/");
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/login") ? n : "/";
}

async function login(formData: FormData) {
  "use server";
  const id = String(formData.get("id") ?? "").trim();
  const pw = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));
  const cred = credentials();

  const okId = cred ? safeEqual(id, cred.id) : false;
  const okPw = cred ? safeEqual(pw, cred.password) : false;

  if (!cred || !(okId && okPw)) {
    await new Promise((r) => setTimeout(r, 600)); // 무차별 대입 속도 늦추기
    const q = new URLSearchParams({ error: cred ? "1" : "config" });
    if (next !== "/") q.set("next", next);
    if (id) q.set("id", id);
    redirect(`/login?${q}`);
  }

  (await cookies()).set(AUTH_COOKIE, await sessionToken(cred.id, cred.password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30일 로그인 유지
  });
  redirect(next);
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string; id?: string }> }) {
  const { error, next, id } = await searchParams;
  // 이미 로그인돼 있으면 바로 대시보드로
  if (await isValidSession((await cookies()).get(AUTH_COOKIE)?.value)) redirect(safeNext(next));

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
          <form action={login} className="space-y-5 rounded-[15px] bg-surface-solid/80 p-6 backdrop-blur-xl sm:p-7">
            <div>
              <h1 className="font-display text-lg font-bold">로그인</h1>
              <p className="mt-1 text-xs text-muted">등록된 계정으로 로그인하세요.</p>
            </div>

            <input type="hidden" name="next" value={safeNext(next)} />

            <label className="block">
              <span className="label">아이디</span>
              <input
                name="id"
                defaultValue={id ?? ""}
                autoFocus={!id}
                required
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                className="input mt-1.5 py-2.5"
                placeholder="아이디"
              />
            </label>

            <label className="block">
              <span className="label">비밀번호</span>
              <input
                type="password"
                name="password"
                autoFocus={!!id}
                required
                autoComplete="current-password"
                className="input mt-1.5 py-2.5"
                placeholder="비밀번호"
              />
            </label>

            {error === "1" && (
              <p className="rounded-lg border border-up/40 bg-up/10 px-3 py-2 text-sm text-up" role="alert">
                아이디 또는 비밀번호가 맞지 않아요.
              </p>
            )}
            {error === "config" && (
              <p className="rounded-lg border border-neon-amber/40 bg-neon-amber/10 px-3 py-2 text-sm text-neon-amber" role="alert">
                서버에 계정이 설정되지 않았어요. 환경변수 AUTH_ID · AUTH_PASSWORD를 확인하세요.
              </p>
            )}

            <button className="btn-primary w-full py-3 text-[15px]">로그인</button>
          </form>
        </section>

        <p className="mt-6 text-center text-[11px] text-muted">로그인 상태는 이 기기에서 30일간 유지돼요.</p>
      </div>
    </main>
  );
}
