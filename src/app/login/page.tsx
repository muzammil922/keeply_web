"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { GooButton, GooCard } from "@/features/shell/GooBox";
import { fetchSession, loginAccount, loginGoogle, registerAccount } from "@/shared/api";
import { notifyAuth, useKeeplySession } from "@/shared/session";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, string>) => void;
        };
      };
    };
  }
}

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const session = useKeeplySession();
  const googleBox = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const next = params.get("next") || "/dashboard";

  useEffect(() => {
    if (session?.user) router.replace(next);
  }, [session, next, router]);

  useEffect(() => {
    let cancelled = false;
    fetchSession()
      .then((current) => {
        const clientId = current.googleClientId || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
        if (!clientId || cancelled) return;
        const start = () => {
          if (!window.google || !googleBox.current || cancelled) return;
          window.google.accounts.id.initialize({
            client_id: clientId,
            callback: async (response) => {
              setBusy(true);
              setError("");
              try {
                await loginGoogle(response.credential);
                notifyAuth();
                router.replace(next);
              } catch (err) {
                setError(err instanceof Error ? err.message : "Google login failed.");
              } finally {
                setBusy(false);
              }
            },
          });
          googleBox.current.innerHTML = "";
          window.google.accounts.id.renderButton(googleBox.current, {
            theme: "outline",
            size: "large",
            width: "320",
            text: mode === "register" ? "signup_with" : "signin_with",
          });
          setGoogleReady(true);
        };
        if (window.google) {
          start();
          return;
        }
        const script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.onload = start;
        document.body.appendChild(script);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [mode, next, router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "register") await registerAccount({ email, password, name });
      else await loginAccount({ email, password });
      notifyAuth();
      router.replace(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-banner login-banner">
        <div className="site-wrap">
          <h1>{mode === "register" ? "Create an account" : "Login"}</h1>
          <p className="muted">Use Google, or make an account with your email.</p>
        </div>
      </div>
      <div className="page">
        <div className="site-wrap login-wrap">
          <GooCard className="stack login-card">
            <div ref={googleBox} className="google-slot" />
            {!googleReady ? <p className="muted">Google login shows here when a Google client ID is set. Email login works now.</p> : null}
            <form className="stack" onSubmit={submit}>
              {mode === "register" ? (
                <input className="field" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              ) : null}
              <input className="field" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
              <input
                className="field"
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                required
                minLength={8}
              />
              <GooButton dark disabled={busy} type="submit">
                {busy ? "Please wait..." : mode === "register" ? "Create account" : "Login"}
              </GooButton>
            </form>
            {error ? <p className="error">{error}</p> : null}
            <p className="muted">
              {mode === "register" ? "Already have an account?" : "New here?"}{" "}
              <button type="button" className="text-link" onClick={() => setMode(mode === "register" ? "login" : "register")}>
                {mode === "register" ? "Login" : "Create an account"}
              </button>
            </p>
            <p className="muted">
              <Link href="/">Back home</Link>
            </p>
          </GooCard>
        </div>
      </div>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="page"><div className="site-wrap"><p className="muted">Loading login...</p></div></div>}>
      <LoginInner />
    </Suspense>
  );
}
