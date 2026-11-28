"use client";

import { useEffect, useRef, useState } from "react";
import { useSceneMotion } from "./motion";
import styles from "./page-accent.module.css";
import { AccentArt, type Accent } from "./accent-art";

export function PageAccent({ kind }: { kind: Accent }) {
  const { ref, active, visible, foreground } = useSceneMotion();
  const consumed = useRef(false);
  const [play, setPlay] = useState(false);
  useEffect(() => {
    if (!visible || !foreground || consumed.current) return;
    consumed.current = true;
    if (!active) return;
    const frame = requestAnimationFrame(() => setPlay(true));
    return () => cancelAnimationFrame(frame);
  }, [active, visible, foreground]);
  useEffect(() => { if (active) return; const frame = requestAnimationFrame(() => setPlay(false)); return () => cancelAnimationFrame(frame); }, [active]);
  return <div onAnimationEnd={() => setPlay(false)} ref={ref} className={styles.accent} data-kind={kind} data-play={play && active} aria-hidden="true">
    <AccentArt kind={kind} />
  </div>;
}

export function CopyEmail({ email }: { email: string }) {
  const [available, setAvailable] = useState(false), [status, setStatus] = useState("");
  useEffect(() => { const frame = requestAnimationFrame(() => setAvailable(Boolean(navigator.clipboard?.writeText))); return () => cancelAnimationFrame(frame); }, []);
  useEffect(() => { if (!status) return; const timer = setTimeout(() => setStatus(""), 2000); return () => clearTimeout(timer); }, [status]);
  if (!available) return null;
  return <span className={styles.copy}><button type="button" className="button button-secondary" aria-label={`Copy email ${email}`} onClick={async () => {
    try { await navigator.clipboard.writeText(email); setStatus("Copied"); } catch { setStatus("Select email to copy"); }
  }}>Copy email</button><span role="status">{status === "Copied" && (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">
      <path fill="currentColor" d="M1 5h2v2h2V5h2V3h2V1h2v4H9v2H7v2H5v2H3V9H1z" />
    </svg>
  )}{status}</span></span>;
}
