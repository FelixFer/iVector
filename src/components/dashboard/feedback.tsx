import styles from "./dashboard.module.css";

export function Feedback({ message, error }: { message?: string; error?: string }) {
  if (error) return <p className={styles.status} data-error role="alert">{error}</p>;
  if (message) return <p className={styles.status} role="status">{message}</p>;
  return null;
}
