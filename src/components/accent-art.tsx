import styles from "./page-accent.module.css";

export type Accent = "About" | "Research" | "Projects" | "People" | "Publications" | "Virtual Lab" | "Not found";

const silhouettes: Record<Exclude<Accent, "Not found">, string> = {
  About: "M5 2h6v2h1v2h1v2H3V6h1V4h1zM7 8h2v4h3v2H4v-2h3z",
  Research: "M1 3h5v1h4V3h5v9h-5v1H6v-1H1zm2 2v5h4V6H6V5zm10 0h-3v1H9v4h4z",
  Projects: "M1 2h14v9H9v2h3v1H4v-1h3v-2H1zm2 2v5h10V4z",
  People: "M2 2h4v4H2zm8 0h4v4h-4zM1 7h6v6H1zm8 0h6v6H9z",
  Publications: "M3 2h10v3H3zM1 6h12v3H1zm2 4h12v3H3z",
  "Virtual Lab": "M3 1h10v13h2v1H1v-1h2zm2 2v11h6V3zm3 5h2v2H8z",
};

export function AccentIcon({ kind }: { kind: keyof typeof silhouettes }) {
  return <svg viewBox="0 0 16 16" width="32" height="32" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
    <path d={silhouettes[kind]} fillRule="evenodd" />
  </svg>;
}

export function AccentArt({ kind }: { kind: Accent }) {
  return (
    <svg viewBox="0 0 96 72" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="var(--color-control-border)" d="M8 64h80v2H8z" />
      {kind === "About" && <><path fill="var(--color-blue)" d="M14 52h38v10H14z" /><path fill="var(--color-text)" d="M58 58h24v4H58zM68 28h4v30h-4z" /><path className={styles.detail} fill="#edc987" d="M62 14h16l8 18H54z" /><path fill="var(--color-paper)" d="M18 54h30v4H18z" /></>}
      {kind === "Research" && <><path fill="var(--color-blue)" d="M10 20h34l4 4 4-4h34v40H52l-4 4-4-4H10z" /><path fill="var(--color-paper)" d="M14 24h28v32H14zM54 24h28v32H54z" /><path fill="var(--color-text)" d="M46 26h4v32h-4z" /><path className={styles.detail} fill="var(--color-link)" d="M20 34h18v2H20zM20 42h14v2H20zM60 34h16v2H60z" /></>}
      {kind === "Projects" && <><path fill="var(--color-text)" d="M14 12h68v40H14zM44 52h8v8h14v4H30v-4h14z" /><path fill="var(--color-blue)" d="M18 16h60v32H18z" /><g className={styles.detail}><path fill="var(--color-paper)" d="M26 24h44v20H26z" /><path fill="var(--color-link)" d="M26 24h44v4H26zM32 34h20v2H32z" /></g></>}
      {kind === "People" && <><g className={styles.detail} fill="var(--color-blue)"><path d="M24 14h12v18H24zM60 14h12v18H60zM24 48h12v16H24zM60 48h12v16H60z" /></g><path fill="#bd977a" d="M16 30h64v20H16z" /><path fill="var(--color-text)" d="M20 50h4v12h-4zM72 50h4v12h-4z" /><path fill="var(--color-paper)" d="M38 34h20v12H38z" /></>}
      {kind === "Publications" && <><path fill="var(--color-blue)" d="M14 50h64v12H14z" /><path fill="#ddcbdf" d="M20 36h62v12H20z" /><path fill="#ddc7af" d="M14 20h60v14H14z" /><path fill="var(--color-paper)" d="M18 24h52v6H18zM24 40h54v4H24zM18 54h56v4H18z" /><path className={styles.detail} fill="var(--color-link)" d="M54 20h8v22l-4-4-4 4z" /></>}
      {kind === "Virtual Lab" && <><path fill="var(--color-text)" d="M24 10h48v54H24z" /><path fill="var(--color-paper)" d="M29 15h38v49H29z" /><path fill="var(--color-link)" d="M30 18h8v3h8v3h7v40H30z" /><path fill="var(--color-blue)" d="M34 22h4v3h8v3h3v32H34z" /><path fill="var(--color-text)" d="M42 43h4v4h-4z" /><path fill="var(--color-control-border)" d="M15 64h66v4H15z" /></>}
      {kind === "Not found" && <><path fill="var(--color-text)" d="M44 20h7v44h-7z" /><path fill="var(--color-link)" d="M21 18h43v4h6v14H21v-4h-5V22h5z" /><path fill="var(--color-on-accent)" d="M27 24h28v4H27z" /><path fill="var(--color-green)" d="M17 64h62v4H17z" /></>}
    </svg>
  );
}
