"use client";

import gsap from "gsap";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Goo } from "@/features/jelly/Goo";
import { fetchSession } from "@/shared/api";
import { listNotes, saveNote } from "@/shared/db";
import type { AccountUser, QuotaSnapshot } from "@/shared/types";
import { ShellMotion } from "./ShellMotion";

const NAV = [
  { href: "/tools", label: "Tools" },
  { href: "/grab", label: "Grab" },
  { href: "/library", label: "Library" },
  { href: "/notes", label: "Notes" },
  { href: "/ask", label: "Ask" },
];

function slide(bead: HTMLElement, to: HTMLElement | null) {
  if (!to?.offsetWidth) {
    gsap.to(bead, { opacity: 0, scale: 0.6, duration: 0.25, overwrite: "auto" });
    return;
  }
  const l = to.offsetLeft, r = l + to.offsetWidth, hidden = +gsap.getProperty(bead, "opacity") < 0.1, right = l > parseFloat(String(gsap.getProperty(bead, "--l")));
  if (hidden) gsap.set(bead, { "--l": `${l}px`, "--r": `${r}px` });
  const front = { duration: 0.28, ease: "power3.out" }, back = { duration: 0.7, ease: "elastic.out(1,0.6)", delay: 0.04 };
  gsap.to(bead, { opacity: 1, scale: 1, duration: 0.2, overwrite: true });
  gsap.to(bead, { "--r": `${r}px`, ...(right ? front : back) });
  gsap.to(bead, { "--l": `${l}px`, ...(right ? back : front) });
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const landing = pathname === "/";
  const dashboard = pathname.startsWith("/dashboard");
  const [quota, setQuota] = useState<QuotaSnapshot | null>(null);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [reminder, setReminder] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const links = useRef<HTMLElement>(null);
  const bead = useRef<HTMLSpanElement>(null);

  const here = NAV.find((item) => pathname.startsWith(item.href))?.href;
  const home = () => {
    if (!bead.current || !links.current) return;
    slide(bead.current, links.current.querySelector<HTMLElement>("[aria-current]"));
  };

  useEffect(() => {
    home();
  }, [here]);

  useEffect(() => {
    if (landing || dashboard) return;
    document.documentElement.classList.add("open");
    document.documentElement.classList.remove("landing", "light");
  }, [landing, dashboard, pathname]);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    const refreshQuota = () => {
      fetchSession()
        .then((session) => {
          setQuota(session.quota);
          setUser(session.user);
          setSessionReady(true);
        })
        .catch(() => setSessionReady(true));
    };
    refreshQuota();
    window.addEventListener("keeply-quota", refreshQuota);
    window.addEventListener("keeply-auth", refreshQuota);

    listNotes().then(async (notes) => {
      const due = notes.find((note) => !note.reminded && new Date(note.reminderAt).getTime() <= Date.now());
      if (!due) return;
      setReminder(`Review “${due.title}” today.`);
      if (Notification.permission === "granted") {
        new Notification("Keeply reminder", { body: `Review ${due.title}` });
      }
      await saveNote({ ...due, reminded: true });
    });

    return () => {
      window.removeEventListener("keeply-quota", refreshQuota);
      window.removeEventListener("keeply-auth", refreshQuota);
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  if (landing || dashboard) return <>{children}</>;

  const accountHref = user ? "/dashboard" : "/login";
  const accountLabel = user ? "Dashboard" : "Login";

  return (
    <div className="site">
      <ShellMotion />
      <header className="nav" onPointerLeave={home}>
        <Goo />
        <Link className="logo" href="/" suppressHydrationWarning>
          Keeply
        </Link>
        <nav ref={links} aria-label="Main">
          <span ref={bead} className="bead" />
          {NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active || undefined}
                onPointerEnter={(e) => bead.current && slide(bead.current, e.currentTarget)}
                onFocus={(e) => bead.current && slide(bead.current, e.currentTarget)}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="nav-end">
          <Link href="/settings" className="plan-chip desktop-only">
            {quota?.plan === "plus" ? "Plus" : "Free"}
          </Link>
          {sessionReady ? (
            <Link className="cta" href={accountHref}>
              <Goo dark />
              <span>{accountLabel}</span>
            </Link>
          ) : null}
          <button
            className="menu-btn"
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      <nav className={`menu-sheet ${menuOpen ? "open" : ""}`} aria-label="Pages">
        <Link href="/">Home</Link>
        {NAV.map((item) => (
          <Link key={item.href} href={item.href}>
            {item.label}
          </Link>
        ))}
        <Link href="/settings">Settings</Link>
        {sessionReady ? <Link href={accountHref}>{accountLabel}</Link> : null}
      </nav>

      <main className="site-main">
        {reminder ? (
          <div className="site-wrap">
            <div className="banner">{reminder}</div>
          </div>
        ) : null}
        {children}
      </main>

      <footer>
        <nav aria-label="Around Keeply">
          <Link href="/">Home</Link>
          <Link href="/tools">Tools</Link>
          <Link href="/grab">Grab</Link>
          <Link href="/library">Library</Link>
          <Link href="/notes">Notes</Link>
          <Link href="/ask">Ask</Link>
          <Link href="/settings">Settings</Link>
        </nav>
        <p>
          Files stay in this browser. Grab downloads to this device and only takes links you have the rights to keep.
        </p>
      </footer>
    </div>
  );
}
