"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { GameClose } from "@/components/game-close";
import { signalMonitor } from "./scene-data";
import { puzzles, rules, runSignal } from "./signal-box-model";
import styles from "./signal-box.module.css";
import sceneStyles from "./virtual-lab.module.css";

function readSignal(signal: string) {
  return [...signal].map(lamp => lamp === "1" ? "on" : "off").join(", ");
}

function Lamps({ signal, label }: { signal: string; label?: string }) {
  return <span className={styles.lamps} role="img" aria-label={label ? `${label}, ${readSignal(signal)}` : readSignal(signal)}>
    {[...signal].map((lamp, index) => <span key={index} aria-hidden="true" className={styles.lamp} data-lit={lamp === "1"} />)}
  </span>;
}

function SignalChange({ input, output }: { input: string; output: string }) {
  return <div className={styles.signalChange}>
    <Lamps signal={input} label="Input" />
    <span aria-hidden="true">→</span>
    <Lamps signal={output} label="Output" />
  </div>;
}

function Puzzle({ index, next }: { index: number; next: () => void }) {
  const puzzle = puzzles[index];
  const rule = rules[puzzle.rule];
  const output = runSignal(puzzle.input, puzzle.rule);
  const [chosen, setChosen] = useState<string>();
  const solved = chosen === output;
  const reveal = useRef<HTMLHeadingElement>(null);

  useEffect(() => { if (solved) reveal.current?.focus(); }, [solved]);

  return <div className={styles.body}>
    <p>See how the box changes the lamps. Pick the output that follows the same rule.</p>
    <div className={styles.clues}>
      <section className={styles.example} aria-labelledby="signal-example">
        <h3 id="signal-example">Example</h3>
        <div className={styles.labels} aria-hidden="true"><span>Input</span><span>Output</span></div>
        {puzzle.examples.map(input => <SignalChange key={input} input={input} output={runSignal(input, puzzle.rule)} />)}
      </section>
      <section className={styles.turn} aria-labelledby="signal-turn">
        <h3 id="signal-turn">Your turn</h3>
        <div className={styles.labels} aria-hidden="true">New input</div>
        <Lamps signal={puzzle.input} label="New input" />
      </section>
    </div>
    <div className={styles.answers} role="group" aria-label="Choose an output">
      {puzzle.choices.map((choice, option) => <button type="button" className="button button-secondary" key={choice}
        aria-label={`Option ${"ABC"[option]}, ${readSignal(choice)}`} disabled={solved}
        data-answer={chosen === choice ? solved ? "correct" : "incorrect" : undefined}
        onClick={() => setChosen(choice)}>
        <span aria-hidden="true">{"ABC"[option]}</span><Lamps signal={choice} />
      </button>)}
    </div>
    <p className={styles.feedback} role="status">
      {chosen && !solved ? "That output doesn’t match the rule. Try another pattern." : ""}
    </p>
    <details className={styles.hint}>
      <summary><span className={styles.showHint}>Show hint</span><span className={styles.hideHint}>Hide hint</span></summary>
      <p>{rule.hint}</p>
    </details>
    {solved && <section className={styles.result}>
      <h3 ref={reveal} tabIndex={-1}>Correct! {rule.name}.</h3>
      <p>{rule.hint}</p>
      <div className={styles.casing}><SignalChange input={puzzle.input} output={output} /></div>
      <button type="button" className="button" onClick={next}>
        {index === puzzles.length - 1 ? "Play again" : "Next puzzle"}
      </button>
    </section>}
  </div>;
}

export default function SignalBox({ ref, reachable, stop }: { ref: Ref<{ open: (control: HTMLElement) => void }>; reachable: boolean; stop: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);

  function open(control: HTMLElement) {
    if (!reachable || !dialog.current || document.querySelector("dialog[open]")) return;
    stop();
    opener.current = control;
    dialog.current.showModal();
    title.current?.focus();
  }
  useImperativeHandle(ref, () => ({ open }));

  return <>
    <div className={styles.monitor} style={{ left: `${signalMonitor.x / 2.4}%`, top: `${signalMonitor.y / 1.4}%` }}>
      <button ref={trigger} type="button" className={styles.trigger} aria-label="Inspect Signal Box" aria-haspopup="dialog" aria-disabled={!reachable}
        onClick={event => open(event.currentTarget)}>
        <span className={styles.nameplate} aria-hidden="true">Signal Box</span>
      </button>
      <span className={styles.prompt} aria-live="polite">{reachable && <>
        <span className={sceneStyles.keyboardPrompt}>E to play</span>
        <span className={sceneStyles.touchPrompt}>Tap monitor to play</span>
      </>}</span>
    </div>
    <dialog ref={dialog} className={`pixel-dialog ${styles.dialog}`} aria-labelledby="signal-title" aria-describedby="signal-progress" onClose={() => {
      const modal = dialog.current;
      if (modal?.open) return;
      const focused = document.activeElement;
      // Native dismissal already restores focus in most browsers. Leave subsequent input alone.
      if (focused !== document.body && !modal?.contains(focused)) return;
      const target = opener.current;
      (target?.isConnected ? target : trigger.current)?.focus({ preventScroll: true });
    }}>
      <header className={styles.header}>
        <div><h2 ref={title} tabIndex={-1} id="signal-title">The Signal Box</h2><p id="signal-progress">Puzzle {index + 1} of {puzzles.length}</p></div>
        <GameClose onClick={() => dialog.current?.close()} />
      </header>
      <Puzzle key={index} index={index} next={() => {
        setIndex(previous => (previous + 1) % puzzles.length);
        title.current?.focus();
        if (dialog.current) dialog.current.scrollTop = 0;
      }} />
    </dialog>
  </>;
}
