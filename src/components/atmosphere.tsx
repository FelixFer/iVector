"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { atmosphereKey, readAtmosphere, type Lighting } from "./atmosphere-preference";
import styles from "./atmosphere.module.css";

const Atmosphere = createContext({
  ready: false,
  lighting: "day" as Lighting,
  choose: (() => {}) as (value: Lighting) => void,
});

export function AtmosphereProvider({ children }: { children: ReactNode }) {
  const [lighting, setLighting] = useState<Lighting>("day");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    function sync() {
      try { setLighting(readAtmosphere(localStorage.getItem(atmosphereKey))); } catch {}
    }
    function onStorage(event: StorageEvent) {
      if (event.key === atmosphereKey || event.key === null) sync();
    }
    const frame = requestAnimationFrame(() => {
      sync();
      setReady(true);
    });
    window.addEventListener("storage", onStorage);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!ready || root.dataset.atmosphere === lighting) return;
    root.dataset.themeChanging = "true";
    root.dataset.atmosphere = lighting;
    let painted = 0;
    const frame = requestAnimationFrame(() => {
      painted = requestAnimationFrame(() => { delete root.dataset.themeChanging; });
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(painted);
      delete root.dataset.themeChanging;
    };
  }, [lighting, ready]);

  function choose(value: Lighting) {
    setLighting(value);
    try { localStorage.setItem(atmosphereKey, JSON.stringify({ version: 1, lighting: value })); } catch {}
  }

  return <Atmosphere.Provider value={{ ready, lighting, choose }}>{children}</Atmosphere.Provider>;
}

export function useAtmosphere() { return useContext(Atmosphere); }

export function AtmosphereControls() {
  const { ready, lighting, choose } = useAtmosphere();
  const dark = lighting === "night";
  return <div className={styles.slot}>
    {ready && <button type="button" role="switch" aria-label="Dark mode" aria-checked={dark}
      className={styles.switch} onClick={() => choose(dark ? "day" : "night")}>
      <span className={styles.thumb} aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" fill="currentColor">
          <path d={dark ? "M5 1h5v2H7v2H5v5h2v2h5v-2h2v3h-2v2H5v-2H3v-3H1V5h2V3h2z" : "M5 5h6v6H5zM7 0h2v3H7zM7 13h2v3H7zM0 7h3v2H0zM13 7h3v2h-3zM2 2h2v2H2zm10 0h2v2h-2zM2 12h2v2H2zm10 0h2v2h-2z"} />
        </svg>
      </span>
      <svg className={styles.sky} width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true">
        <path d={dark ? "M4 2h2v2h2v2H6v2H4V6H2V4h2zM11 9h2v2h2v2h-2v2h-2v-2H9v-2h2z" : "M5 5h6v2h2v2h3v4H0V9h3V7h2z"} />
      </svg>
    </button>}
  </div>;
}
