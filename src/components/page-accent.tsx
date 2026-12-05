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
