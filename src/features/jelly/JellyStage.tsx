"use client";

import { useEffect, useRef } from "react";
import { FRAG, VERT } from "./shader";

export type JellyLook = {
  mold: number;
  jelly: string;
  milk: string;
};

function hex(value: string) {
  const n = value.replace("#", "");
  return [
    parseInt(n.slice(0, 2), 16) / 255,
    parseInt(n.slice(2, 4), 16) / 255,
    parseInt(n.slice(4, 6), 16) / 255,
  ] as const;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) || "compile");
  }
  return shader;
}

export function JellyStage({ look }: { look: JellyLook }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lookRef = useRef(look);
  lookRef.current = look;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const light = new URLSearchParams(window.location.search).has("light");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (light || reduced) {
      canvas.dataset.fallback = "true";
      return;
    }

    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) {
      canvas.dataset.fallback = "true";
      return;
    }

    let program: WebGLProgram | null = null;
    try {
      const vs = compile(gl, gl.VERTEX_SHADER, VERT);
      const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
      program = gl.createProgram();
      if (!program) throw new Error("program");
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("link");
    } catch {
      canvas.dataset.fallback = "true";
      return;
    }

    const pointer = { x: 0.5, y: 0.5 };
    const onMove = (event: PointerEvent) => {
      pointer.x = event.clientX / window.innerWidth;
      pointer.y = 1 - event.clientY / window.innerHeight;
    };
    window.addEventListener("pointermove", onMove);

    let frame = 0;
    let from = lookRef.current.mold;
    let to = lookRef.current.mold;
    let morph = 1;
    let last = performance.now();
    const start = last;

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const next = lookRef.current;
      if (next.mold !== to) {
        from = morph > 0.5 ? to : from;
        to = next.mold;
        morph = 0;
      }
      morph = Math.min(1, morph + dt * 2.4);

      const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
      const width = Math.floor(window.innerWidth * dpr);
      const height = Math.floor(window.innerHeight * dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      const jelly = hex(next.jelly);
      const milk = hex(next.milk);
      const phone = window.innerWidth <= 900;
      const fade = Math.max(0, 1 - window.scrollY / Math.max(window.innerHeight * 0.95, 1));
      canvas.style.opacity = String(fade);
      gl.uniform2f(gl.getUniformLocation(program, "uRes"), width, height);
      gl.uniform2f(gl.getUniformLocation(program, "uPointer"), pointer.x, pointer.y);
      gl.uniform2f(gl.getUniformLocation(program, "uSpot"), 0.5, phone ? 0.34 : 0.32);
      gl.uniform1f(gl.getUniformLocation(program, "uTime"), (now - start) / 1000);
      gl.uniform1f(gl.getUniformLocation(program, "uMorph"), morph);
      gl.uniform1f(gl.getUniformLocation(program, "uScale"), phone ? 0.26 : 0.48);
      gl.uniform1i(gl.getUniformLocation(program, "uFrom"), from);
      gl.uniform1i(gl.getUniformLocation(program, "uTo"), to);
      gl.uniform3f(gl.getUniformLocation(program, "uJelly"), jelly[0], jelly[1], jelly[2]);
      gl.uniform3f(gl.getUniformLocation(program, "uMilk"), milk[0], milk[1], milk[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="jelly-canvas" aria-hidden="true" />
      <div className="jelly-fallback" aria-hidden="true" style={{ background: look.milk }}>
        <span style={{ background: look.jelly }} />
      </div>
    </>
  );
}
