import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DriveAuthError, ReauthError, createFile, findFile, getFileMeta, readFile, refreshAccessToken, updateFile } from "@/lib/server/google";
import { SESSION_COOKIE, cookieOptions, readSession, seal, type Session } from "@/lib/session";

// 로그인한 사용자의 Google Drive에 있는 LifePortfolio.json 읽기/쓰기
const MAX_BYTES = 2 * 1024 * 1024;

async function withDrive(fn: (token: string) => Promise<Response>): Promise<Response> {
  const store = await cookies();
  const session = await readSession(store.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let s: Session = session;
  const refresh = async () => {
    const t = await refreshAccessToken(s.rt);
    s = { ...s, at: t.accessToken, atExp: t.expiresAt };
    // 갱신한 액세스 토큰을 쿠키에 다시 저장 (세션 만료일은 그대로)
    store.set(SESSION_COOKIE, await seal(s), cookieOptions(Math.max(1, Math.floor((s.exp - Date.now()) / 1000))));
  };

  try {
    if (!s.at || !s.atExp || s.atExp < Date.now() + 60_000) await refresh();
    try {
      return await fn(s.at!);
    } catch (e) {
      if (!(e instanceof DriveAuthError)) throw e;
      await refresh(); // 토큰이 만료 전에 무효화된 경우 한 번만 재시도
      return await fn(s.at!);
    }
  } catch (e) {
    if (e instanceof ReauthError || e instanceof DriveAuthError) {
      store.delete(SESSION_COOKIE);
      return NextResponse.json({ error: "reauth", message: e.message }, { status: 401 });
    }
    console.error("[drive]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "drive", message: e instanceof Error ? e.message : "Google Drive 오류" }, { status: 502 });
  }
}

export async function GET() {
  return withDrive(async (token) => {
    const file = await findFile(token);
    if (!file) return NextResponse.json({ file: null, data: null });
    return NextResponse.json({ file, data: await readFile(token, file.id) });
  });
}

/**
 * body: { data, base, fileId? }
 * base = 이 기기가 마지막으로 맞춘 드라이브 파일의 modifiedTime.
 * 드라이브 쪽이 그 뒤에 바뀌었으면 덮어쓰지 않고 409와 드라이브 내용을 돌려줌.
 */
export async function PUT(request: Request) {
  const text = await request.text();
  if (text.length > MAX_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });
  let body: { data?: unknown; base?: string | null; fileId?: string | null };
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }
  const data = body.data as { version?: unknown } | undefined;
  if (!data || typeof data !== "object" || data.version !== 1) return NextResponse.json({ error: "bad_data" }, { status: 400 });

  return withDrive(async (token) => {
    let file = null;
    if (body.fileId) {
      file = await getFileMeta(token, body.fileId).catch((e) => {
        if (e instanceof DriveAuthError) throw e;
        return null; // 삭제된 파일
      });
    }
    file ??= await findFile(token);

    if (file && file.modifiedTime !== body.base) {
      return NextResponse.json({ error: "conflict", file, data: await readFile(token, file.id) }, { status: 409 });
    }
    const saved = file ? await updateFile(token, file.id, data) : await createFile(token, data);
    return NextResponse.json({ file: saved });
  });
}
