"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Goo } from "@/features/jelly/Goo";

export function GooButton({
  dark = false,
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { dark?: boolean; children: ReactNode }) {
  return (
    <button className={`btn ${dark ? "btn-primary" : "btn-ghost"} ${className}`.trim()} {...props}>
      <Goo dark={dark} />
      <span>{children}</span>
    </button>
  );
}

export function GooLink({
  href,
  dark = false,
  className = "",
  children,
}: {
  href: string;
  dark?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={`btn ${dark ? "btn-primary" : "btn-ghost"} ${className}`.trim()}>
      <Goo dark={dark} />
      <span>{children}</span>
    </Link>
  );
}

export function GooCard({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`card ${className}`.trim()}>
      <Goo most={34} />
      {children}
    </section>
  );
}
