"use client";

import { usePathname } from "next/navigation";

export function useAppPath() {
  const pathname = usePathname();
  const inDashboard = pathname.startsWith("/dashboard");
  return (path: string) => (inDashboard ? `/dashboard${path}` : path);
}
