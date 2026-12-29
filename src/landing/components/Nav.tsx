"use client";

import gsap from 'gsap';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useKeeplySession } from '@/shared/session';
import { Goo } from './Goo';

const LINKS = [['/tools', 'Tools'], ['/grab', 'Grab'], ['/library', 'Library'], ['/notes', 'Notes'], ['/ask', 'Ask']] as const;

/** Send the bubble to a link, or away. Its front edge goes first and its back edge snaps after it. */
function slide(bead: HTMLElement, to: HTMLElement | null) {
  if (!to?.offsetWidth) { gsap.to(bead, { opacity: 0, scale: 0.6, duration: 0.25, overwrite: 'auto' }); return; }
  const l = to.offsetLeft, r = l + to.offsetWidth, hidden = +gsap.getProperty(bead, 'opacity') < 0.1, right = l > parseFloat(String(gsap.getProperty(bead, '--l')));
  if (hidden) gsap.set(bead, { '--l': `${l}px`, '--r': `${r}px` });
  const front = { duration: 0.28, ease: 'power3.out' }, back = { duration: 0.7, ease: 'elastic.out(1,0.6)', delay: 0.04 };
  gsap.to(bead, { opacity: 1, scale: 1, duration: 0.2, overwrite: true });
  gsap.to(bead, { '--r': `${r}px`, ...(right ? front : back) }); gsap.to(bead, { '--l': `${l}px`, ...(right ? back : front) });
}

export function Nav() {
  const pathname = usePathname(), links = useRef<HTMLElement>(null), bead = useRef<HTMLSpanElement>(null);
  const session = useKeeplySession();
  const accountHref = session?.user ? '/dashboard' : '/login';
  const accountLabel = session?.user ? 'Dashboard' : 'Login';
  const here = LINKS.find(([href]) => pathname.startsWith(href))?.[0];
  const home = () => slide(bead.current!, links.current!.querySelector<HTMLElement>('[aria-current]'));
  useEffect(home, [here]);
  return (
    <header className="nav" onPointerLeave={home}>
      <Goo />
      <Link className="logo" href="/">Keeply</Link>
      <nav ref={links} aria-label="Main">
        <span ref={bead} className="bead" />
        {LINKS.map(([href, text]) => (
          <Link key={href} href={href} aria-current={here === href || undefined} onPointerEnter={(e) => slide(bead.current!, e.currentTarget)} onFocus={(e) => slide(bead.current!, e.currentTarget)}>{text}</Link>
        ))}
      </nav>
      <div className="nav-end">
        <Link href="/settings" className="plan-chip">
          {session?.quota?.plan === "plus" ? "Plus" : "Free"}
        </Link>
        <Link className="cta" href={accountHref}><Goo dark /><span>{accountLabel}</span></Link>
      </div>
    </header>
  );
}
