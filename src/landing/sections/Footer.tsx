"use client";

import Link from 'next/link';
import { useKeeplySession } from '@/shared/session';

const LINKS = [['/', 'Home'], ['/tools', 'Tools'], ['/grab', 'Grab'], ['/library', 'Library'], ['/notes', 'Notes'], ['/ask', 'Ask']] as const;

export function Footer() {
  const session = useKeeplySession();
  const accountHref = session?.user ? '/dashboard' : '/login';
  const accountLabel = session?.user ? 'Dashboard' : 'Login';
  return (
    <footer>
      <nav aria-label="Around Keeply">
        {LINKS.map(([href, text]) => <Link key={href} href={href}>{text}</Link>)}
        {session ? <Link href={accountHref}>{accountLabel}</Link> : null}
      </nav>
    </footer>
  );
}
