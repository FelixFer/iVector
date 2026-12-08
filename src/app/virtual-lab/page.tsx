import { AtmosphereControls } from "@/components/atmosphere";
import { PixelArrow } from "@/components/pixel-link";
import pixel from "@/components/pixel-link.module.css";
import Link from "next/link";
import { LabEmail, Wordmark } from "@/components/site-shell";
import { publicMetadata } from "@/data/seo";
import Playable from "./playable";
import { guides } from "./scene-data";
import styles from "./virtual-lab.module.css";

export function generateMetadata() { return publicMetadata("/virtual-lab/"); }

export default function VirtualLabPage() {
  return <>
    <header className={styles.header}>
      <div className={`container ${styles.headerInner}`}>
        <Wordmark />
        <Link href="/" className="button button-secondary">Back to Website</Link>
        <AtmosphereControls />
      </div>
    </header>
    <main className={`container ${styles.main}`} id="main" tabIndex={-1}>
      <div className={styles.heading}>
        <h1>Virtual Lab</h1>
      </div>
      <Playable />
      <nav className={styles.destinations} aria-label="Scene destinations">
        {guides.map(({ href, label }) => (
          <Link className={`${pixel.panel} ${styles[label.toLowerCase()]}`} key={href} href={href}>
            {label}<PixelArrow />
          </Link>
        ))}
      </nav>
      <p className={styles.contact}><LabEmail /></p>
    </main>
  </>;
}
