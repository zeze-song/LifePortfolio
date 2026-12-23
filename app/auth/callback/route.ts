import { NextResponse, type NextRequest } from "next/server";
import { DRIVE_SCOPE, emailAllowed, exchangeCode } from "@/lib/server/google";
import { OAUTH_COOKIE, SESSION_COOKIE, SESSION_MAX_AGE, cookieOptions, seal, unseal, type Session } from "@/lib/session";

// Google 동의 후 돌아오는 곳: code → 토큰 교환 → 세션 쿠키 발급
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const fail = (error: string) => {
    const res = NextResponse.redirect(new URL(`/login?error=${error}`, request.url));
    res.cookies.delete(OAUTH_COOKIE);
    return res;
  };

  const saved = await unseal<{ state: string; next: string; exp: number }>(request.cookies.get(OAUTH_COOKIE)?.value);
  if (searchParams.get("error")) return fail("cancelled"); // 사용자가 동의 화면에서 취소
  const code = searchParams.get("code");
  if (!saved || !code || searchParams.get("state") !== saved.state) return fail("state");

  try {
    const { tokens, claims } = await exchangeCode(code, origin);

    if (!claims.email || claims.email_verified === false) return fail("denied");
    if (!emailAllowed(claims.email)) return fail("denied");
    // 동의 화면에서 드라이브 체크박스를 해제하면 drive.file 없이 로그인됨
    if (!(tokens.scope ?? "").split(" ").includes(DRIVE_SCOPE)) return fail("scope");

    if (!tokens.refresh_token) {
      // 예전에 동의한 계정: 리프레시 토큰을 받으려면 동의 화면을 한 번 더 거쳐야 함
      const retry = NextResponse.redirect(new URL(`/auth/google?consent=1&next=${encodeURIComponent(saved.next)}`, request.url));
      retry.cookies.delete(OAUTH_COOKIE);
      return retry;
    }

    const session: Session = {
      sub: claims.sub,
      email: claims.email,
      name: claims.name || claims.email.split("@")[0],
      picture: claims.picture,
      rt: tokens.refresh_token,
      at: tokens.access_token,
      atExp: Date.now() + tokens.expires_in * 1000,
      exp: Date.now() + SESSION_MAX_AGE * 1000,
    };
    const res = NextResponse.redirect(new URL(saved.next, request.url));
    res.cookies.set(SESSION_COOKIE, await seal(session), cookieOptions(SESSION_MAX_AGE));
    res.cookies.delete(OAUTH_COOKIE);
    return res;
  } catch (e) {
    console.error("[auth] Google 로그인 실패:", e instanceof Error ? e.message : e);
    return fail("failed");
  }
}
