import type { Metadata, Viewport } from "next";
import { Bagel_Fat_One, Figtree } from "next/font/google";
import { AppShell } from "@/features/shell/AppShell";
import "./globals.css";

const display = Bagel_Fat_One({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
});

const body = Figtree({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: "Keeply",
  description: "Save your files, turn them into notes, and use PDF and image tools.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Keeply" },
};

export const viewport: Viewport = {
  themeColor: "#ff9fb2",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`open ${display.variable} ${body.variable}`} suppressHydrationWarning>
      <body className={body.className} suppressHydrationWarning>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
