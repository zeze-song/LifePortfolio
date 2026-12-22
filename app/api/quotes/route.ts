import { NextResponse, type NextRequest } from "next/server";
import { getQuotes } from "@/lib/server/marketData";

// GET /api/quotes?kr=005930,360750&us=QQQ,NVDA
const list = (v: string | null, re: RegExp, max: number) =>
  Array.from(new Set((v ?? "").split(",").map((s) => s.trim().toUpperCase().replace(/^A(?=[0-9])/, "")).filter((s) => re.test(s)))).slice(0, max);

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const kr = list(sp.get("kr"), /^[0-9A-Z]{6}$/, 40);
  const us = list(sp.get("us"), /^[A-Z][A-Z0-9.\-]{0,9}$/, 40);
  const result = await getQuotes({ kr, us });
  return NextResponse.json({ ...result, fetchedAt: new Date().toISOString() });
}
