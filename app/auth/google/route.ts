import { NextResponse, type NextRequest } from "next/server";
import { authUrl, googleConfig } from "@/lib/server/google";
import { OAUTH_COOKIE, cookieOptions, safeNext, seal, sessionSecretOk } from "@/lib/session";

// "Google로 계속하기" → Google 동의 화면으로 이동
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));

  if (!googleConfig() || !sessionSecretOk()) {
    return NextResponse.redirect(new URL("/login?error=config", request.url));
  }

  const state = crypto.randomUUID();
  const res = NextResponse.redirect(authUrl({ origin, state, consent: searchParams.get("consent") === "1" }));
  // CSRF 방지용 state와 돌아갈 경로를 10분짜리 암호화 쿠키에 보관
  res.cookies.set(OAUTH_COOKIE, await seal({ state, next, exp: Date.now() + 10 * 60 * 1000 }), cookieOptions(10 * 60));
  return res;
}
