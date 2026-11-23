type Signal = `${0 | 1}${0 | 1}${0 | 1}${0 | 1}`;
type Rule = "left" | "reverse" | "flip-last";

export const rules = {
  left: { name: "Shift left", hint: "Slide the lamps one space left. Move the first lamp to the far right." },
  reverse: { name: "Reverse the order", hint: "Read the lamps from right to left. Keep each lamp on or off as it was." },
  "flip-last": { name: "Flip the last lamp", hint: "Change the far-right lamp from on to off or off to on. Leave the first three as they are." },
} satisfies Record<Rule, { name: string; hint: string }>;

export const puzzles = [
  { rule: "left", examples: ["1010", "1001"], input: "0110", choices: ["0110", "1100", "0011"] },
  { rule: "reverse", examples: ["1100"], input: "1011", choices: ["1101", "0111", "1010"] },
  { rule: "flip-last", examples: ["0101"], input: "1001", choices: ["0001", "0011", "1000"] },
] as const satisfies readonly { rule: Rule; examples: readonly Signal[]; input: Signal; choices: readonly [Signal, Signal, Signal] }[];

export function runSignal([first, second, third, last]: Signal, rule: Rule) {
  switch (rule) {
    case "left": return second + third + last + first;
    case "reverse": return last + third + second + first;
    case "flip-last": return first + second + third + (last === "0" ? "1" : "0");
  }
}
