import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { SESSION_COOKIE, readSession, toUser } from "@/lib/session";

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  // proxy가 먼저 막지만, 사용자 정보(드라이브 계정)를 화면에 넘기려고 한 번 더 읽음
  const session = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect("/login");
  return <AppShell user={toUser(session)}>{children}</AppShell>;
}
