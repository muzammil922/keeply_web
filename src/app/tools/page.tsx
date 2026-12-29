"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Goo } from "@/features/jelly/Goo";
import { useAppPath } from "@/shared/appPath";
import { findTool, TOOL_GROUPS, TOOLS, type ToolGroup } from "@/shared/toolCatalog";

function readIds(key: string) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.map(String) : [];
  } catch {
    return [];
  }
}

export default function ToolsPage() {
  const path = useAppPath();
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    setFavorites(readIds("keeply_fav_tools"));
    setRecent(readIds("keeply_recent_tools"));
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOOLS;
    return TOOLS.filter((tool) => `${tool.title} ${tool.text} ${tool.keys} ${tool.group}`.toLowerCase().includes(q));
  }, [query]);
  const firstGroup = TOOL_GROUPS.find((group) => visible.some((tool) => tool.group === group));
  const favoriteTools = favorites.map((id) => findTool(id)).filter((tool) => tool && visible.includes(tool));
  const recentTools = recent.map((id) => findTool(id)).filter((tool) => tool && visible.includes(tool));

  const search = (
    <label className="tools-search">
      <span className="sr-only">Search tools</span>
      <input
        className="field"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search PDF, image, video, or any tool"
        aria-label="Search tools"
      />
    </label>
  );

  function tiles(items: typeof TOOLS) {
    return (
      <div className="grid-tools">
        {items.map((tool) => {
          const content = (
            <>
              <Goo most={32} />
              <span className="tool-kicker">{tool.group}{tool.plus ? " · Plus · Coming soon" : ""}</span>
              <div>
                <strong>{tool.title}</strong>
                <p className="muted">{tool.text}</p>
              </div>
            </>
          );
          if (tool.plus) {
            return (
              <div className="tool-tile tool-tile-locked" aria-disabled="true" key={tool.id}>
                {content}
              </div>
            );
          }
          return (
            <Link className="tool-tile" href={path(`/tools/${tool.id}`)} key={tool.id}>
              {content}
            </Link>
          );
        })}
      </div>
    );
  }

  return (
    <>
      <div className="page-banner">
        <div className="site-wrap">
          <h1>Tools</h1>
          <p className="muted">File, video, developer, and daily tools in one place. These run in the browser.</p>
        </div>
      </div>
      <div className="page">
        <div className="site-wrap stack">
          {favoriteTools.length ? (
            <section>
              <div className="section-head tools-section">
                <h2>Favorites</h2>
                {!firstGroup ? search : null}
              </div>
              {tiles(favoriteTools as typeof TOOLS)}
            </section>
          ) : null}
          {recentTools.length ? (
            <section>
              <div className="section-head tools-section"><h2>Recent</h2></div>
              {tiles(recentTools as typeof TOOLS)}
            </section>
          ) : null}
          {TOOL_GROUPS.map((group: ToolGroup) => {
            const items = visible.filter((tool) => tool.group === group);
            if (!items.length) return null;
            return (
              <section key={group}>
                <div className="section-head tools-section">
                  <h2>{group}</h2>
                  {group === firstGroup ? search : null}
                </div>
                {tiles(items)}
              </section>
            );
          })}
          {!visible.length ? (
            <section>
              <div className="section-head tools-section">
                <h2>Tools</h2>
                {search}
              </div>
              <div className="empty"><p className="muted">No tool matches that search.</p></div>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
