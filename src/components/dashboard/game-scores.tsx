"use client";
import { useState } from "react";
import styles from "./dashboard.module.css";
export default function GameScores({
  token,
}: {
  token: () => Promise<string>;
}) {
  const [scores, setScores] = useState<
    { id: string; nickname: string; day: string; hidden: boolean }[]
  >([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function load(hide?: string) {
    setBusy(true);
    setMessage(hide ? "Hiding score…" : "Loading scores…");
    try {
      const base = process.env.NEXT_PUBLIC_GAME_API_URL;
      if (!base) throw new Error("Game service is not configured.");
      const headers = { Authorization: `Bearer ${await token()}` };
      if (hide) {
        const response = await fetch(`${base}/admin/hide/${hide}`, {
          method: "POST",
          headers,
        });
        if (!response.ok) throw new Error("Could not hide score.");
      }
      const response = await fetch(`${base}/admin`, { headers });
      if (!response.ok)
        throw new Error("Could not load scores. Sign in again.");
      const result = await response.json();
      setScores(result.scores);
      setMessage(hide ? "Score hidden." : result.scores.length ? "" : "No scores listed.");
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.scoreModeration} aria-labelledby="staff-game-scores">
      <div className={styles.editorHeading}>
        <h2 id="staff-game-scores">Game scores</h2>
        <button type="button" className="button button-secondary" disabled={busy} onClick={() => void load()}>
          Load game scores
        </button>
      </div>
      <p className={styles.hint} role="status">{message}</p>
      {scores.length > 0 && <ul className={styles.scoreList}>
        {scores.map((score) => (
          <li key={score.id}>
            <div><strong>{score.nickname}</strong><br /><time className={styles.hint} dateTime={score.day.slice(0, 10)}>{score.day.slice(0, 10)}</time></div>
            {score.hidden ? (
              <span className={styles.hint}>Hidden</span>
            ) : (
              <button
                type="button"
                className="button button-secondary"
                disabled={busy}
                aria-label={`Hide score for ${score.nickname}`}
                onClick={() => void load(score.id)}
              >
                Hide score
              </button>
            )}
          </li>
        ))}
      </ul>}
    </section>
  );
}
