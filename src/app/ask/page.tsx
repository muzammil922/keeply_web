"use client";

import "@/features/dashboard/dashboard.css";
import { KeeplyChat } from "@/features/dashboard/KeeplyChat";

export default function AskPage() {
  return (
    <div className="ask-dash-wrap">
      <KeeplyChat mode="public" />
    </div>
  );
}
