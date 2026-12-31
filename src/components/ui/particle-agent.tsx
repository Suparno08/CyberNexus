"use client";
import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type AgentState = "idle" | "analyzing" | "safe" | "warn" | "bad";

interface ParticleAgentProps {
  state?: AgentState;
  className?: string;
  compact?: boolean;
}

const STATE_PALETTE: Record<AgentState, { core: [number, number, number]; rim: [number, number, number]; speed: number }> = {
  idle: { core: [0.55, 0.72, 1.0], rim: [0.46, 0.25, 0.92], speed: 0.9 },
  analyzing: { core: [0.35, 0.85, 1.0], rim: [0.89, 0.45, 0.22], speed: 2.35 },
  safe: { core: [0.35, 0.92, 0.65], rim: [0.16, 0.62, 0.78], speed: 1.05 },
  warn: { core: [1.0, 0.78, 0.35], rim: [0.88, 0.38, 0.16], speed: 1.5 },
  bad: { core: [1.0, 0.4, 0.48], rim: [0.76, 0.14, 0.38], speed: 2.0 },
};

const VERT_SRC = `
attribute vec3 aPos;
attribute float aKind;
attribute float aSeed;
uniform float uTime;
uniform vec2 uPointer;
uniform float uWorking;
uniform float uPixelRatio;
uniform float uAspect;
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec3 p = aPos;

  // Breathing idle float
  float breath = sin(uTime * 1.15 + aSeed * 6.2831) * 0.025;
  p.y += breath * (aKind < 0.5 ? 1.0 : 0.6);

  // Subtle particle shimmer when analyzing
  float swirl = uWorking * 0.045;
  float ang = aSeed * 6.2831 + uTime * (1.2 + uWorking * 2.4);
  p.x += cos(ang) * swirl * (aKind > 0.75 ? 1.5 : 0.55);
  p.y += sin(ang * 1.3) * swirl * 0.5;
  p.z += sin(ang) * swirl;

  // Head tracks cursor while idle; locks forward while working
  float trackAmt = (1.0 - uWorking * 0.82);
  float headMask = smoothstep(0.08, 0.32, aKind);
  float yaw = uPointer.x * 0.52 * trackAmt * (0.25 + 0.75 * headMask);
  float pitch = uPointer.y * 0.32 * trackAmt * (0.2 + 0.8 * headMask);

  // Subtle scanning orbit during analyzing
  yaw += uWorking * sin(uTime * 1.8) * 0.14;

  // Rotate around Y
  float cy = cos(yaw), sy = sin(yaw);
  vec3 r = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);

  // Rotate around X
  float cx = cos(pitch), sx = sin(pitch);
  vec3 r2 = vec3(r.x, cx * r.y - sx * r.z, sx * r.y + cx * r.z);

  // Perspective projection
  float z = r2.z + 2.55;
  float persp = 1.95 / max(z, 0.6);
  vec2 ndc = r2.xy * persp;
  ndc.x /= max(uAspect, 0.55);

  gl_Position = vec4(ndc, clamp(r2.z * 0.25, -0.9, 0.9), 1.0);

  // Depth-attenuated point size
  float baseSize = (aKind > 0.85 ? 2.3 : aKind > 0.4 ? 2.8 : 2.1);
  gl_PointSize = clamp((baseSize + uWorking * 0.75) * persp * uPixelRatio * 1.45, 1.4, 9.0);

  // Color gradient from core to rim
  float edge = clamp(length(r2.xy) * 1.15 + sin(aSeed * 12.0 + uTime) * 0.12, 0.0, 1.0);
  vColor = mix(uCoreColor, uRimColor, edge * 0.82);

  // Halo & bright eye-line band
  float depthFade = smoothstep(-0.75, 0.65, r2.z);
  float alpha = (aKind > 0.85 ? 0.34 : 0.52) + depthFade * 0.42;
  if (aKind > 0.45 && aKind < 0.55) {
    // Subtle glowing visor band on the faceless head
    vColor = mix(vColor, vec3(1.0), 0.58 + uWorking * 0.25);
    alpha = 0.92;
  }
  vAlpha = alpha * (0.72 + 0.28 * sin(uTime * 1.7 + aSeed * 18.0));
}
`;

const FRAG_SRC = `
precision mediump float;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 d = gl_PointCoord - vec2(0.5);
  float r = dot(d, d);
  if (r > 0.25) discard;
  float glow = smoothstep(0.25, 0.0, r);
  gl_FragColor = vec4(vColor * (0.9 + glow * 0.45), vAlpha * glow);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

/** Generate a faceless particle bust + orbiting signal ring inspired by @movin's Particle Agent. */
function buildAgentGeometry(count: number) {
  const positions = new Float32Array(count * 3);
  const kinds = new Float32Array(count);
  const seeds = new Float32Array(count);

  let idx = 0;
  const push = (x: number, y: number, z: number, kind: number) => {
    if (idx >= count) return;
    positions[idx * 3] = x;
    positions[idx * 3 + 1] = y;
    positions[idx * 3 + 2] = z;
    kinds[idx] = kind;
    seeds[idx] = Math.random();
    idx++;
  };

  // 1) Head sphere (44% of particles) — faceless rounded sentinel head
  const headCount = Math.floor(count * 0.44);
  for (let i = 0; i < headCount; i++) {
    const u = Math.random() * 2 - 1;
    const theta = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const radius = 0.28 + (Math.random() - 0.5) * 0.025;
    const x = s * Math.cos(theta) * radius * 0.9;
    const y = u * radius * 1.05 + 0.24;
    const z = s * Math.sin(theta) * radius * 0.92;
    // Slight visor highlight arc on the front
    const isVisor = z > 0.16 && Math.abs(y - 0.26) < 0.045 && Math.abs(x) < 0.17;
    push(x, y, z, isVisor ? 0.5 : 0.72);
  }

  // 2) Shoulders & torso bust (36% of particles)
  const torsoCount = Math.floor(count * 0.36);
  for (let i = 0; i < torsoCount; i++) {
    const t = Math.random(); // 0 = neck base, 1 = lower chest
    const angle = Math.random() * Math.PI * 2;
    const spreadX = 0.14 + Math.pow(t, 0.58) * 0.44;
    const spreadZ = 0.12 + Math.pow(t, 0.65) * 0.2;
    const shell = 0.85 + Math.random() * 0.18;
    const x = Math.cos(angle) * spreadX * shell;
    const y = -0.04 - t * 0.58;
    const z = Math.sin(angle) * spreadZ * shell;
    push(x, y, z, 0.1);
  }

  // 3) Orbiting sentinel ring (20% of particles)
  while (idx < count) {
    const angle = Math.random() * Math.PI * 2;
    const ringR = 0.62 + (Math.random() - 0.5) * 0.1;
    const x = Math.cos(angle) * ringR;
    const z = Math.sin(angle) * ringR;
    const y = Math.sin(angle * 2) * 0.08 + 0.12 + (Math.random() - 0.5) * 0.04;
    push(x, y, z, 0.92);
  }

  return { positions, kinds, seeds };
}

export const ParticleAgent: React.FC<ParticleAgentProps> = ({
  state = "idle",
  className,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<AgentState>(state);
  stateRef.current = state;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
    });

    if (!gl) {
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

    gl.useProgram(program);

    const particleCount = compact ? 1400 : 2800;
    const { positions, kinds, seeds } = buildAgentGeometry(particleCount);

    const makeBuf = (data: Float32Array, attrib: string, size: number) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(program, attrib);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      return buf;
    };

    const posBuf = makeBuf(positions, "aPos", 3);
    const kindBuf = makeBuf(kinds, "aKind", 1);
    const seedBuf = makeBuf(seeds, "aSeed", 1);

    const uTime = gl.getUniformLocation(program, "uTime");
    const uPointer = gl.getUniformLocation(program, "uPointer");
    const uWorking = gl.getUniformLocation(program, "uWorking");
    const uPixelRatio = gl.getUniformLocation(program, "uPixelRatio");
    const uAspect = gl.getUniformLocation(program, "uAspect");
    const uCoreColor = gl.getUniformLocation(program, "uCoreColor");
    const uRimColor = gl.getUniformLocation(program, "uRimColor");

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.clearColor(0, 0, 0, 0);

    const pointerTarget = { x: 0, y: 0 };
    const pointerCurr = { x: 0, y: 0 };
    const coreCurr: [number, number, number] = [...STATE_PALETTE.idle.core];
    const rimCurr: [number, number, number] = [...STATE_PALETTE.idle.rim];
    let workingCurr = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / Math.max(window.innerWidth * 0.4, 240)));
      const ny = Math.max(-1, Math.min(1, (e.clientY - cy) / Math.max(window.innerHeight * 0.4, 240)));
      pointerTarget.x = nx;
      pointerTarget.y = ny;
    };

    const onPointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);

    let rafId = 0;
    let simTime = 0;
    let last = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 1;
      const h = canvas.clientHeight || 1;
      const targetW = Math.floor(w * dpr);
      const targetH = Math.floor(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(uPixelRatio, dpr);
      gl.uniform1f(uAspect, w / h);
    };

    const render = (now: number) => {
      resize();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const pal = STATE_PALETTE[stateRef.current];
      const workingTarget = stateRef.current === "analyzing" ? 1 : 0;
      const lerp = 1 - Math.exp(-dt * 4.2);

      simTime += (prefersReduced ? 0.12 : 1) * dt * pal.speed;
      pointerCurr.x += (pointerTarget.x - pointerCurr.x) * (1 - Math.exp(-dt * 5.0));
      pointerCurr.y += (pointerTarget.y - pointerCurr.y) * (1 - Math.exp(-dt * 5.0));
      workingCurr += (workingTarget - workingCurr) * lerp;

      for (let i = 0; i < 3; i++) {
        coreCurr[i] += (pal.core[i] - coreCurr[i]) * lerp;
        rimCurr[i] += (pal.rim[i] - rimCurr[i]) * lerp;
      }

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, simTime);
      gl.uniform2f(uPointer, pointerCurr.x, pointerCurr.y);
      gl.uniform1f(uWorking, workingCurr);
      gl.uniform3fv(uCoreColor, coreCurr);
      gl.uniform3fv(uRimColor, rimCurr);
      gl.drawArrays(gl.POINTS, 0, particleCount);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      gl.deleteBuffer(posBuf);
      gl.deleteBuffer(kindBuf);
      gl.deleteBuffer(seedBuf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [compact]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={`CyberNexus Particle Sentinel (${state})`}
      className={cn("block h-full w-full pointer-events-none select-none", className)}
    />
  );
};
