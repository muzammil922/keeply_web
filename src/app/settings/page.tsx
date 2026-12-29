"use client";

import { useEffect, useState } from "react";
import { GooButton, GooCard } from "@/features/shell/GooBox";
import { demoDowngrade, fetchSession, logoutAccount } from "@/shared/api";
import { notifyAuth } from "@/shared/session";
import type { AccountUser, QuotaSnapshot } from "@/shared/types";

export default function SettingsPage() {
  const [quota, setQuota] = useState<QuotaSnapshot | null>(null);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [billingMode, setBillingMode] = useState("demo");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function refresh() {
    const session = await fetchSession();
    setQuota(session.quota);
    setUser(session.user);
    setBillingMode(session.billingMode);
  }

  useEffect(() => {
    refresh().catch(() => setError("Could not load account status."));
  }, []);

  return (
    <>
      <div className="page-banner">
        <div className="site-wrap">
          <h1>Settings</h1>
          <p className="muted">Plan, usage limits, and privacy.</p>
        </div>
      </div>
      <div className="page">
        <div className="site-wrap settings-grid">
          <GooCard className="stack">
            <h2>Plan</h2>
            {quota ? (
              <>
                <p>Current plan: <strong>{quota.plan === "plus" ? "Plus" : "Free"}</strong></p>
                <p className="muted">Chat {quota.askUsed}/{quota.askLimit} · Describe {quota.describeUsed}/{quota.describeLimit}</p>
                <p className="muted">Notes kept on this plan: {quota.noteLimit}</p>
                <p className="muted">
                  {quota.plan === "plus" ? "Chat limit resets next month." : "Chat limit resets in 24 hours."} One chat uses one. Next reset {new Date(quota.resetAt).toLocaleString()}
                </p>
                {quota.planEndsAt ? <p className="muted">Plus ends {new Date(quota.planEndsAt).toLocaleString()}</p> : null}
              </>
            ) : (
              <p className="muted">Loading plan...</p>
            )}
            <div className="btn-row">
              <GooButton dark disabled aria-disabled="true">Plus · Coming soon</GooButton>
              {billingMode === "demo" && quota?.plan === "plus" ? (
                <GooButton
                  onClick={async () => {
                    await demoDowngrade();
                    await refresh();
                    window.dispatchEvent(new Event("keeply-quota"));
                    setMessage("Back on Free. Ads are visible again.");
                  }}
                >
                  Use Free
                </GooButton>
              ) : null}
            </div>
            <p className="muted">Plus subscription is locked for now — coming soon. Free plan and AI Ask chat remain active.</p>
            {message ? <p className="success">{message}</p> : null}
            {error ? <p className="error">{error}</p> : null}
          </GooCard>
          <GooCard className="stack">
            <h2>Account</h2>
            {user ? (
              <>
                <p>{user.name}</p>
                <p className="muted">{user.email}</p>
                <GooButton
                  onClick={async () => {
                    await logoutAccount();
                    notifyAuth();
                    setUser(null);
                    setMessage("Logged out.");
                  }}
                >
                  Log out
                </GooButton>
              </>
            ) : (
              <p className="muted">Login to open the dashboard. <a href="/login">Login</a></p>
            )}
          </GooCard>
          <GooCard>
            <h2>Privacy</h2>
            <p>Files and notes stay on this device. Describe and Ask send only a small preview or note summaries to the Keeply API.</p>
            <p>Keeply saves files you own or direct file links you are allowed to keep. It does not download videos from social, streaming, or movie sites.</p>
          </GooCard>
        </div>
      </div>
    </>
  );
}
