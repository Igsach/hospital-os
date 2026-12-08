import React from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/server/auth/session";
import { AppShell } from "@/components/shell/AppShell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({ children }: { children: React.ReactNode }) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  return <AppShell>{children}</AppShell>;
}
