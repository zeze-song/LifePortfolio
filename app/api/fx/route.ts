import { NextResponse } from "next/server";

// USD/KRW 환율. 무료 공개 API(open.er-api.com, 일 1회 갱신)를 1시간 캐시.
export const revalidate = 3600;

export async function GET() {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    const rate = data?.rates?.KRW;
    if (typeof rate !== "number") throw new Error("no KRW rate");
    return NextResponse.json({
      rate,
      updatedAt: data.time_last_update_utc ?? null,
      source: "open.er-api.com",
    });
  } catch (e) {
    return NextResponse.json({ error: "환율을 가져오지 못했어요", detail: String(e) }, { status: 502 });
  }
}
