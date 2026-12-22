// 로그인: 아이디/비밀번호는 환경변수(AUTH_ID, AUTH_PASSWORD)에서만 읽음.
// 로컬은 .env.local, Vercel은 프로젝트 환경변수에 설정. 값이 없으면 아무도 로그인할 수 없음(fail-closed).
export const AUTH_COOKIE = "lp_session";

export function credentials() {
  const id = process.env.AUTH_ID;
  const password = process.env.AUTH_PASSWORD;
  return id && password ? { id, password } : null;
}

/** 쿠키에는 아이디·비밀번호 대신 해시만 저장 */
export async function sessionToken(id: string, password: string) {
  const data = new TextEncoder().encode(`life-portfolio:${id}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function isValidSession(token: string | undefined) {
  const cred = credentials();
  if (!cred || !token) return false;
  return token === (await sessionToken(cred.id, cred.password));
}

/** 길이와 무관하게 비교 시간을 일정하게 */
export function safeEqual(a: string, b: string) {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}
