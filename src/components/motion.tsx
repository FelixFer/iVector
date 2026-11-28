"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useAtmosphere } from "./atmosphere";
import { WorkspaceArt } from "./workspace-art";
const Motion = createContext({ paused: true, ready: false });
export function MotionProvider({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(true);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => { setPaused(query.matches); setReady(true); };
    update(); query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => { document.documentElement.dataset.motionPaused = String(paused); }, [paused]);
  return <Motion.Provider value={{ paused, ready }}>{children}</Motion.Provider>;
}
export function useSceneMotion() {
  const { paused, ready } = useContext(Motion);
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false), [foreground, setForeground] = useState(false);
  useEffect(() => {
    const node = ref.current;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    if (node) observer.observe(node);
    const update = () => setForeground(!document.hidden);
    update(); document.addEventListener("visibilitychange", update);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", update); };
  }, []);
  return { ref, active: ready && !paused && visible && foreground, visible, foreground, paused, ready };
}
export function WorkspaceAmbience() {
  const { ref, active, paused, ready } = useSceneMotion();
  const atmosphere = useAtmosphere();
  const [passes, setPasses] = useState({ day: "idle", night: "idle" });
  useEffect(() => {
    if (!ready || !atmosphere.ready) return;
    const next = { ...passes };
    for (const lighting of ["day", "night"] as const) {
      const eligible = active && atmosphere.lighting === lighting;
      if (paused || (passes[lighting] === "running" && !eligible)) next[lighting] = "settled";
      else if (passes[lighting] === "idle" && eligible) next[lighting] = "running";
    }
    if (next.day === passes.day && next.night === passes.night) return;
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) setPasses(next); });
    return () => { cancelled = true; };
  }, [ready, atmosphere.ready, atmosphere.lighting, active, paused, passes]);
  return <div ref={ref} className="workspace-ambience" aria-hidden="true" data-active={active} data-cloud-state={passes.day} data-lamp-state={passes.night}>
    <WorkspaceArt onCloudEnd={() => setPasses(previous => ({ ...previous, day: "settled" }))}
      onLampEnd={() => setPasses(previous => ({ ...previous, night: "settled" }))} />
  </div>;
}
