"use client";

import { useEffect, useState } from "react";
import { fetchSession, type SessionPayload } from "./api";

export function notifyAuth() {
  window.dispatchEvent(new Event("keeply-auth"));
  window.dispatchEvent(new Event("keeply-quota"));
}

export function useKeeplySession() {
  const [session, setSession] = useState<SessionPayload | null>(null);

  useEffect(() => {
    const load = () => {
      fetchSession()
        .then(setSession)
        .catch(() => undefined);
    };
    load();
    window.addEventListener("keeply-auth", load);
    window.addEventListener("keeply-quota", load);
    return () => {
      window.removeEventListener("keeply-auth", load);
      window.removeEventListener("keeply-quota", load);
    };
  }, []);

  return session;
}
