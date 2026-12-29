"use client";

import { useEffect, useRef } from 'react';
import { NamePlates } from './components/NamePlates';
import './landing.css';
import { Nav } from './components/Nav';
import { JellicoProvider } from './jellico/JellicoProvider';
import { useArrival } from './jellico/useArrival';
import { useJellico } from './jellico/useJellico';
import { Footer } from './sections/Footer';
import { GetJellico } from './sections/GetJellico';
import { Hero } from './sections/Hero';
import { HisDay } from './sections/HisDay';
import { HowHeSplits } from './sections/HowHeSplits';
import { Questions } from './sections/Questions';
import { WhoHeCanBe } from './sections/WhoHeCanBe';
import { YouStayTheBoss } from './sections/YouStayTheBoss';

export function App() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('landing');
    root.classList.remove('open');
    return () => {
      root.classList.remove('landing', 'light');
      root.classList.add('open');
    };
  }, []);
  return (
    <JellicoProvider>
      <Page />
    </JellicoProvider>
  );
}

function Page() {
  const page = useRef<HTMLDivElement>(null), { open, broken } = useJellico();
  useArrival(page, open);
  return (
    <div ref={page} className={broken ? 'broken' : undefined}>
      <NamePlates />
      <Nav />
      <main>
        <Hero />
        <WhoHeCanBe />
        <HisDay />
        <HowHeSplits />
        <YouStayTheBoss />
        <Questions />
        <GetJellico />
      </main>
      <Footer />
    </div>
  );
}
