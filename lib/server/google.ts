import "server-only";

// Google OAuth(로그인) + Google Drive(데이터 파일) — 서버에서만 실행.
// drive.file 권한: 이 앱이 만든 파일만 보이고, 사용자의 다른 드라이브 파일에는 접근할 수 없음.

export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
export const SCOPES = ["openid", "email", "profile", DRIVE_SCOPE].join(" ");
export const FILE_NAME = "LifePortfolio.json";
const APP_PROP = { key: "lifePortfolio", value: "1" }; // 사용자가 파일 이름을 바꿔도 찾을 수 있게 붙이는 표식

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const DRIVE = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";

export function googleConfig() {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  return id && secret ? { id, secret } : null;
}

/** ALLOWED_EMAILS가 비어 있으면 모든 Google 계정 허용 */
export function emailAllowed(email: string) {
  const list = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.length === 0 || list.includes(email.toLowerCase());
}

/** Google Cloud Console의 "승인된 리디렉션 URI"와 정확히 같아야 함 */
export function redirectUri(origin: string) {
  const base = (process.env.APP_URL || origin).replace(/\/$/, "");
  return `${base}/auth/callback`;
}

export function authUrl(opts: { origin: string; state: string; consent: boolean }) {
  const cfg = googleConfig()!;
  const q = new URLSearchParams({
    client_id: cfg.id,
    redirect_uri: redirectUri(opts.origin),
    response_type: "code",
    scope: SCOPES,
    access_type: "offline",
    include_granted_scopes: "true",
    // 리프레시 토큰은 처음 동의할 때만 오므로, 없으면 consent로 한 번 더 요청
    prompt: opts.consent ? "consent" : "select_account",
    state: opts.state,
  });
  return `${AUTH_URL}?${q}`;
}

export class ReauthError extends Error {
  constructor(msg = "Google 로그인이 만료됐어요") {
    super(msg);
  }
}

type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  id_token?: string;
  error?: string;
};

async function tokenRequest(params: Record<string, string>) {
  const cfg = googleConfig();
  if (!cfg) throw new Error("GOOGLE_CLIENT_ID · GOOGLE_CLIENT_SECRET 환경변수가 필요해요");
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: cfg.id, client_secret: cfg.secret, ...params }),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as TokenResponse;
  if (!res.ok) {
    if (data.error === "invalid_grant") throw new ReauthError();
    throw new Error(`Google 토큰 요청 실패 (${res.status} ${data.error ?? ""})`.trim());
  }
  return data;
}

export type IdClaims = { sub: string; email: string; email_verified?: boolean; name?: string; picture?: string; aud: string; iss: string };

export async function exchangeCode(code: string, origin: string) {
  const t = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri(origin) });
  if (!t.id_token) throw new Error("ID 토큰을 받지 못했어요");
  // 토큰 엔드포인트에서 TLS로 직접 받은 ID 토큰이라 서명 검증 없이 내용만 읽어도 됨 (OIDC Core 3.1.3.7)
  const claims = JSON.parse(Buffer.from(t.id_token.split(".")[1], "base64url").toString("utf8")) as IdClaims;
  if (claims.aud !== googleConfig()!.id || !["https://accounts.google.com", "accounts.google.com"].includes(claims.iss)) {
    throw new Error("ID 토큰이 이 앱용이 아니에요");
  }
  return { tokens: t, claims };
}

export async function refreshAccessToken(refreshToken: string) {
  const t = await tokenRequest({ refresh_token: refreshToken, grant_type: "refresh_token" });
  return { accessToken: t.access_token, expiresAt: Date.now() + t.expires_in * 1000 };
}

// ── Drive ─────────────────────────────────

export class DriveAuthError extends Error {}

export type DriveFile = { id: string; modifiedTime: string };

async function drive(token: string, url: string, init: RequestInit = {}) {
  const res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (res.status === 401) throw new DriveAuthError("Drive 인증 실패");
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const reason = driveErrorReason(body);
    console.error(`[drive] ${res.status} ${reason ?? ""} ${body.slice(0, 300)}`);
    if (reason === "SERVICE_DISABLED" || reason === "accessNotConfigured") {
      throw new Error("Google Cloud 프로젝트에서 Google Drive API가 사용 설정되지 않았어요. Cloud Console → API 및 서비스 → 라이브러리에서 Google Drive API를 '사용'으로 바꿔 주세요");
    }
    if (reason === "insufficientPermissions" || reason === "ACCESS_TOKEN_SCOPE_INSUFFICIENT" || body.includes("insufficient")) {
      throw new ReauthError("드라이브 권한이 없어요. 다시 로그인해서 권한을 허용해 주세요");
    }
    if (reason === "rateLimitExceeded" || reason === "userRateLimitExceeded" || res.status === 429) {
      throw new Error("Google Drive 요청이 너무 많아요. 잠시 후 다시 시도해 주세요");
    }
    throw new Error(`Google Drive 오류 (${res.status}${reason ? ` ${reason}` : ""})`);
  }
  return res;
}

/** Google API 오류 본문에서 사유 코드 추출 */
function driveErrorReason(body: string): string | null {
  try {
    const e = (JSON.parse(body) as { error?: { errors?: { reason?: string }[]; details?: { reason?: string }[]; status?: string } }).error;
    return e?.details?.find((d) => d.reason)?.reason ?? e?.errors?.[0]?.reason ?? e?.status ?? null;
  } catch {
    return null;
  }
}

export async function findFile(token: string): Promise<DriveFile | null> {
  const q = new URLSearchParams({
    q: `appProperties has { key='${APP_PROP.key}' and value='${APP_PROP.value}' } and trashed=false`,
    spaces: "drive",
    fields: "files(id,modifiedTime)",
    orderBy: "modifiedTime desc",
    pageSize: "1",
  });
  const res = await drive(token, `${DRIVE}/files?${q}`);
  const data = (await res.json()) as { files?: DriveFile[] };
  return data.files?.[0] ?? null;
}

/** 휴지통에 들어간 파일은 없는 것으로 봄 */
export async function getFileMeta(token: string, id: string): Promise<DriveFile | null> {
  const res = await drive(token, `${DRIVE}/files/${encodeURIComponent(id)}?fields=id,modifiedTime,trashed`);
  const f = (await res.json()) as DriveFile & { trashed?: boolean };
  return f.trashed ? null : { id: f.id, modifiedTime: f.modifiedTime };
}

export async function readFile(token: string, id: string): Promise<unknown> {
  const res = await drive(token, `${DRIVE}/files/${encodeURIComponent(id)}?alt=media`);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return null; // 사용자가 드라이브에서 직접 망가뜨린 경우
  }
}

export async function createFile(token: string, data: unknown): Promise<DriveFile> {
  const boundary = `lp-${crypto.randomUUID()}`;
  const meta = {
    name: FILE_NAME,
    mimeType: "application/json",
    description: "Life Portfolio 데이터 (앱이 자동으로 저장해요)",
    appProperties: { [APP_PROP.key]: APP_PROP.value },
  };
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(data, null, 2)}\r\n` +
    `--${boundary}--`;
  const res = await drive(token, `${UPLOAD}/files?uploadType=multipart&fields=id,modifiedTime`, {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
  });
  return res.json();
}

export async function updateFile(token: string, id: string, data: unknown): Promise<DriveFile> {
  const res = await drive(token, `${UPLOAD}/files/${encodeURIComponent(id)}?uploadType=media&fields=id,modifiedTime`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data, null, 2),
  });
  return res.json();
}
