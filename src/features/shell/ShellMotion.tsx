"use client";

import gsap from "gsap";
import { useEffect } from "react";
import { jelly } from "@/features/jelly/skin";
import { smoothWheel } from "@/features/jelly/wheel";

export function ShellMotion() {
  useEffect(() => {
    document.documentElement.classList.add("open");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const off = calm ? () => {} : smoothWheel();
    let y = window.scrollY;
    const moved = () => {
      const d = gsap.utils.clamp(-120, 120, window.scrollY - y);
      y = window.scrollY;
      if (!calm) jelly.sag(-d * 0.75);
    };
    window.addEventListener("scroll", moved, { passive: true });
    return () => {
      off();
      window.removeEventListener("scroll", moved);
    };
  }, []);
  return null;
}
