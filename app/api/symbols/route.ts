import { NextResponse, type NextRequest } from "next/server";
import { searchSymbols } from "@/lib/server/marketData";

// GET /api/symbols?q=삼성  /  ?q=QQQ
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 30);
  if (q.length < 1) return NextResponse.json({ hits: [], errors: { KR: null, US: null } });
  return NextResponse.json(await searchSymbols(q));
}
