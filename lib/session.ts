// 로그인 세션: 리프레시 토큰이 들어 있어서 서명만 하지 않고 AES-GCM으로 암호화해 httpOnly 쿠키에 저장.
// 서버 DB가 없으므로 세션 전체가 쿠키 안에 있음(stateless). proxy와 route handler 양쪽에서 사용.
export const SESSION_COOKIE = "lp_session";
export const OAUTH_COOKIE = "lp_oauth";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30일

export type Session = {
  sub: string; // Google 계정 고유 ID
  email: string;
  name: string;
  picture?: string;
  rt: string; // refresh token
  at?: string; // access token 캐시
  atExp?: number; // access token 만료 시각(ms)
  exp: number; // 세션 만료 시각(ms)
};

/** 화면에 넘겨도 되는 정보만 */
export type SessionUser = Pick<Session, "sub" | "email" | "name" | "picture">;

export const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

const enc = new TextEncoder();
const dec = new TextDecoder();
let cachedKey: { secret: string; key: Promise<CryptoKey> } | null = null;

export function sessionSecretOk() {
  return (process.env.SESSION_SECRET ?? "").length >= 32;
}

function key() {
  const secret = process.env.SESSION_SECRET ?? "";
  if (secret.length < 32) throw new Error("SESSION_SECRET 환경변수(32자 이상)가 필요해요");
  if (cachedKey?.secret !== secret) {
    cachedKey = {
      secret,
      key: crypto.subtle
        .digest("SHA-256", enc.encode(`life-portfolio:${secret}`))
        .then((d) => crypto.subtle.importKey("raw", d, "AES-GCM", false, ["encrypt", "decrypt"])),
    };
  }
  return cachedKey.key;
}

const b64u = (b: ArrayBuffer | Uint8Array) => Buffer.from(b instanceof Uint8Array ? b : new Uint8Array(b)).toString("base64url");
const fromB64u = (s: string) => new Uint8Array(Buffer.from(s, "base64url"));

export async function seal(payload: object) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(), enc.encode(JSON.stringify(payload)));
  return `${b64u(iv)}.${b64u(ct)}`;
}

/** 위조·손상·만료(exp)된 값은 null */
export async function unseal<T extends { exp: number }>(token: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    const [iv, ct] = token.split(".");
    if (!iv || !ct) return null;
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64u(iv) }, await key(), fromB64u(ct));
    const data = JSON.parse(dec.decode(plain)) as T;
    return typeof data.exp === "number" && data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

export const readSession = (token: string | undefined) => unseal<Session>(token);

export function toUser(s: Session): SessionUser {
  return { sub: s.sub, email: s.email, name: s.name, picture: s.picture };
}

/** 로그인 후 돌아갈 경로: 같은 사이트 경로만 허용 */
export function safeNext(next: unknown) {
  const n = String(next ?? "/");
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") && !n.startsWith("/login") && !n.startsWith("/auth") ? n : "/";
}
