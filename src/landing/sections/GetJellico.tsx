"use client";

import { useRef, useState } from 'react';
import { Goo } from '../components/Goo';
import { useJellico } from '../jellico/useJellico';

/** The way into the app: upload a file you own, or open the library. */
export function GetJellico() {
  const { stage } = useJellico(), [want, setWant] = useState('');
  const link = useRef<HTMLAnchorElement>(null);
  return (
    <section className="get" id="get" data-stop="get">
      <div className="say">
        <h2>Start with a file.</h2>
        <p className="sub">Upload something you own, keep it in this browser, and turn it into a note when you want.</p>
      </div>
      <div className="room"><i className="wall" /><i className="spot" /></div>
      <div className="press">
        <form className="ask" onSubmit={(e) => { e.preventDefault(); link.current?.click(); }}>
          <Goo dark />
          <div className="line"><label htmlFor="want">I want to</label><input id="want" value={want} placeholder="upload" maxLength={60} autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="go" onChange={(e) => { setWant(e.target.value); stage.current?.tick(); }} /></div>
          <a ref={link} className="fat" href="/upload" onClick={() => stage.current?.cheer()}>Upload a file</a>
        </form>
      </div>
    </section>
  );
}
