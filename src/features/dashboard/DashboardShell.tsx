"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Download,
  Library,
  LogOut,
  Menu,
  NotebookPen,
  PanelLeft,
  Plus,
  Search,
  Settings,
  Upload,
  Wrench,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { logoutAccount } from "@/shared/api";
import { notifyAuth, useKeeplySession } from "@/shared/session";
import "./dashboard.css";

type Chat = { id: string; title: string };

const LINKS = [
  { href: "/dashboard/tools", label: "Tools", icon: Wrench },
  { href: "/dashboard/grab", label: "Grab", icon: Download },
  { href: "/dashboard/library", label: "Library", icon: Library },
  { href: "/dashboard/notes", label: "Notes", icon: NotebookPen },
  { href: "/dashboard/upload", label: "Upload", icon: Upload },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

function loadChats(userId: string): Chat[] {
  try {
    return JSON.parse(localStorage.getItem(`keeply-chats:${userId}`) || "[]") as Chat[];
  } catch {
    return [];
  }
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const session = useKeeplySession();
  const [collapsed, setCollapsed] = useState(false);
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState("");
  const [chats, setChats] = useState<Chat[]>([]);
  const [tip, setTip] = useState<{ label: string; x: number; y: number } | null>(null);
  const user = session?.user;

  function placeTip(label: string, el: HTMLElement) {
    if (!collapsed || window.innerWidth <= 860) return;
    const box = el.getBoundingClientRect();
    setTip({ label, x: box.right + 12, y: box.top + box.height / 2 });
  }

  function tipProps(label: string) {
    return {
      "aria-label": label,
      onMouseEnter: (event: React.MouseEvent<HTMLElement>) => placeTip(label, event.currentTarget),
      onMouseLeave: () => setTip(null),
      onFocus: (event: React.FocusEvent<HTMLElement>) => placeTip(label, event.currentTarget),
      onBlur: () => setTip(null),
    };
  }

  useEffect(() => {
    if (session && !session.user) router.replace("/login?next=/dashboard");
  }, [session, router]);

  useEffect(() => {
    if (!user) return;
    const refresh = () => setChats(loadChats(user.id));
    refresh();
    window.addEventListener("keeply-chats", refresh);
    return () => window.removeEventListener("keeply-chats", refresh);
  }, [user, pathname]);

  useEffect(() => {
    setMenu(false);
    setTip(null);
  }, [pathname]);

  useEffect(() => {
    if (!collapsed) setTip(null);
  }, [collapsed]);

  useEffect(() => {
    const hide = () => setTip(null);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, []);

  const visibleChats = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chats.filter((chat) => !q || chat.title.toLowerCase().includes(q));
  }, [chats, query]);

  if (!session || !user) {
    return (
      <div className="page">
        <div className="site-wrap">
          <p className="muted">Opening dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`dash ${collapsed ? "collapsed" : ""} ${menu ? "menu" : ""}`}>
      <aside className="dash-side">
        <div className="dash-top">
          <Link className="dash-brand" href="/dashboard">
            Keeply
          </Link>
          <button
            className="dash-iconbtn"
            type="button"
            {...tipProps(collapsed ? "Expand sidebar" : "Collapse sidebar")}
            onClick={() => setCollapsed((value) => !value)}
          >
            <PanelLeft size={20} />
          </button>
        </div>
        <div className="dash-scroll">
          <button
            className="dash-new"
            type="button"
            {...tipProps("New chat")}
            onClick={() => {
              window.dispatchEvent(new Event("keeply-new-chat"));
              router.push("/dashboard");
            }}
          >
            <Plus size={18} />
            <span>New chat</span>
          </button>
          <label className="dash-search">
            <Search size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search chats" />
          </label>
          <p className="dash-label">Recents</p>
          {visibleChats.map((chat) => (
            <button
              className="dash-recent"
              type="button"
              key={chat.id}
              {...tipProps(chat.title)}
              onClick={() => {
                sessionStorage.setItem("keeply-open-chat", chat.id);
                window.dispatchEvent(new Event("keeply-open-chat"));
                router.push("/dashboard");
              }}
            >
              <NotebookPen size={16} />
              <span>{chat.title}</span>
            </button>
          ))}
          <p className="dash-label">Keeply</p>
          {LINKS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link className="dash-link" href={item.href} key={item.href} aria-current={active || undefined} {...tipProps(item.label)}>
                <Icon size={18} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
        <div className="dash-foot">
          <button
            className="dash-link"
            type="button"
            {...tipProps("Log out")}
            onClick={async () => {
              await logoutAccount();
              notifyAuth();
              router.replace("/");
            }}
          >
            <LogOut size={18} />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <section className="dash-main">
        <div className="dash-plan-wrap">
          <button
            className="dash-plan"
            type="button"
            aria-label={`${session.quota.plan === "plus" ? "Plus" : "Free"} plan, ${session.quota.askUsed} of ${session.quota.askLimit} chat uses`}
          >
            <span>{session.quota.plan === "plus" ? "Plus" : "Free"}</span>
            <b>{session.quota.askUsed}/{session.quota.askLimit}</b>
          </button>
          {(
            <div className="dash-plan-card" role="tooltip">
              {session.quota.plan === "plus" ? (
                <>
                  <strong>Plus keeps 100 chat uses</strong>
                  <p>This limit runs for the month. One chat uses one.</p>
                  {session.quota.planEndsAt ? <p>Plus ends {new Date(session.quota.planEndsAt).toLocaleDateString()}.</p> : null}
                </>
              ) : (
                <>
                  <strong>Free keeps 10 chat uses</strong>
                  <p>The limit resets in 24 hours. One chat uses one.</p>
                  <button type="button" disabled aria-disabled="true">
                    Plus · Coming soon
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        <div className="dash-bar dash-mobile">
          <button className="dash-iconbtn" type="button" aria-label="Open sidebar" onClick={() => setMenu(true)}>
            <Menu size={20} />
          </button>
          <Link className="dash-brand" href="/dashboard">
            Keeply
          </Link>
          <button
            className="dash-iconbtn"
            type="button"
            aria-label="New chat"
            onClick={() => {
              window.dispatchEvent(new Event("keeply-new-chat"));
              router.push("/dashboard");
            }}
          >
            <Plus size={20} />
          </button>
        </div>
        {children}
      </section>
      {tip ? (
        <div className="dash-tip" role="tooltip" style={{ left: tip.x, top: tip.y }}>
          {tip.label}
        </div>
      ) : null}
    </div>
  );
}
