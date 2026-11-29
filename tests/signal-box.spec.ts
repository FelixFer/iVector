import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { puzzles, runSignal } from "../src/app/virtual-lab/signal-box-model";
import { canInspect, canInspectSignalBox, canStand, movementSpeed, signalMonitor } from "../src/app/virtual-lab/scene-data";

const deskFront = { x: signalMonitor.x, y: 44 };

test("the examples isolate each rule and the correct answer changes position", () => {
  for (const [index, { examples, rule, input, choices }] of puzzles.entries()) {
    const matching = puzzles.filter(candidate =>
      examples.every(example => runSignal(example, rule) === runSignal(example, candidate.rule)),
    );
    expect(matching.map(candidate => candidate.rule)).toEqual([rule]);
    expect(new Set([...examples, input]).size).toBe(examples.length + 1);
    expect(new Set(choices).size).toBe(3);
    const answer = runSignal(input, rule);
    expect(answer).toBe(["1100", "1101", "1000"][index]);
    expect(choices.findIndex(choice => choice === answer)).toBe([1, 0, 2][index]);
  }
  expect(runSignal("1010", "left")).toBe("0101");
  expect(runSignal("1001", "left")).toBe("0011");
});

test("the Signal Box is reachable at the front and side of the desk", () => {
  expect(canStand(deskFront)).toBe(true);
  expect(canInspectSignalBox(deskFront)).toBe(true);
  expect(canInspectSignalBox({ x: 25.5, y: 35 })).toBe(true);
  expect(canInspectSignalBox({ x: signalMonitor.x, y: 48 })).toBe(false);
  expect(canInspect({ x: 103, y: 35 }, { x: 112, y: 35 })).toBe(false);
});

async function walk(page: Page, key: string, distance: number) {
  await page.keyboard.down(key);
  await page.clock.runFor(distance / movementSpeed * 1000);
  await page.keyboard.up(key);
}

async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 24; i++) {
    if (await target.evaluate(element => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

test("the glowing nameplate and monitor share a target apart from the Research Guide", async ({ page }, info) => {
  await page.goto("/virtual-lab/");
  const scene = page.getByRole("group", { name: "Walk around the lab" });
  const monitor = scene.getByRole("button", { name: "Inspect Signal Box" });
  const nameplate = monitor.getByText("Signal Box", { exact: true });
  const artwork = scene.locator("[data-signal-monitor]");
  const sign = scene.getByText("Research", { exact: true });
  const guide = scene.getByRole("button", { name: "Talk to Research Guide" });
  const nightSwitch = page.getByRole("switch", { name: "Dark mode" });
  await expect(monitor).toHaveAttribute("aria-disabled", "true");
  for (const theme of ["day", "night"]) {
    if (theme === "night") await nightSwitch.click();
    await expect(page.locator("html")).toHaveAttribute("data-atmosphere", theme);
    for (const width of [320, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(nameplate).toBeVisible();
      await expect(nameplate).toHaveCSS("background-color", "rgb(220, 232, 245)");
      const [target, plate, screen, roomSign, npc] = await Promise.all(
        [monitor, nameplate, artwork, sign, guide].map(async element => (await element.boundingBox())!),
      );
      expect(target.width).toBeGreaterThanOrEqual(44);
      expect(target.height).toBeGreaterThanOrEqual(44);
      expect(target.x + target.width).toBeLessThanOrEqual(npc.x);
      expect(plate.y).toBeGreaterThan(roomSign.y + roomSign.height);
      for (const visual of [screen, plate]) {
        const { x, y } = visual;
        expect(x).toBeGreaterThanOrEqual(target.x - 0.5);
        expect(y).toBeGreaterThanOrEqual(target.y - 0.5);
        expect(x + visual.width).toBeLessThanOrEqual(target.x + target.width + 0.5);
        expect(y + visual.height).toBeLessThanOrEqual(target.y + target.height + 0.5);
      }
      if (width === 320) expect(plate.y).toBeGreaterThan(screen.y + screen.height);
      else expect(plate.y + plate.height).toBeLessThan(screen.y);
      await scene.screenshot({ path: info.outputPath(`signal-trigger-${theme}-${width}.png`) });
    }
  }
  const glow = await nameplate.evaluate(element => getComputedStyle(element).boxShadow);
  await nameplate.hover();
  await expect(nameplate).not.toHaveCSS("box-shadow", glow);
  await page.mouse.move(0, 0);
  await tabTo(page, monitor);
  await expect(nameplate).not.toHaveCSS("box-shadow", glow);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "The Signal Box" })).toBeHidden();
});

test("walk to the monitor and finish all puzzles using only the keyboard", async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.install();
  await page.goto("/virtual-lab/");
  await page.clock.runFor(100);
  const scene = page.getByRole("group", { name: "Walk around the lab" });
  const monitor = page.getByRole("button", { name: "Inspect Signal Box" });
  const game = page.getByRole("dialog", { name: "The Signal Box" });
  const prompt = scene.getByText("E to play", { exact: true });
  await expect(scene).toBeFocused();
  await expect(scene).toHaveAttribute("data-motion-active", "true");
  await expect(monitor).toHaveAttribute("aria-disabled", "true");
  await expect(prompt).toBeHidden();
  await page.keyboard.press("e");
  await expect(game).toBeHidden();
  await walk(page, "w", 16);
  await walk(page, "a", 120 - deskFront.x);
  await walk(page, "w", 18);
  const player = page.locator("[data-x]");
  expect(Math.abs(Number(await player.getAttribute("data-x")) - deskFront.x)).toBeLessThan(1);
  const atDesk = Number(await player.getAttribute("data-y"));
  expect(atDesk).toBeGreaterThanOrEqual(43.5);
  expect(atDesk).toBeLessThan(44.5);
  await expect(monitor).toHaveAttribute("aria-disabled", "false");
  await expect(prompt).toBeVisible();
  await scene.screenshot({ path: info.outputPath("signal-prompt-desktop.png") });
  await walk(page, "s", 7);
  await expect(prompt).toBeHidden();
  await walk(page, "w", 8);
  await expect(prompt).toBeVisible();
  await page.keyboard.down("w");
  await page.keyboard.press("e");
  await expect(game).toBeVisible();
  const openedAt = await player.getAttribute("data-y");
  await page.clock.runFor(300);
  await expect(player).toHaveAttribute("data-y", openedAt!);
  await page.keyboard.up("w");

  const example = game.getByRole("region", { name: "Example" });
  await expect(example.getByRole("img", { name: "Input, on, off, on, off" })).toBeVisible();
  await expect(example.getByRole("img", { name: "Output, off, on, off, on" })).toBeVisible();
  await expect(example.getByRole("img", { name: "Output, off, off, on, on" })).toBeVisible();
  const wrong = game.getByRole("button", { name: "Option A, off, on, on, off" });
  await tabTo(page, wrong);
  await page.keyboard.press("Space");
  await expect(game.getByRole("status")).toHaveText(/Try another pattern/);
  await tabTo(page, game.locator("summary"));
  await page.keyboard.press("Enter");
  const hint = game.getByText("Slide the lamps one space left. Move the first lamp to the far right.");
  await expect(hint).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(scene).toBeFocused();
  await page.keyboard.press("e");
  await expect(hint).toBeVisible();
  await expect(wrong).toHaveAttribute("data-answer", "incorrect");
  expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations).toEqual([]);
  await page.screenshot({ path: info.outputPath("signal-box-day.png") });

  for (const [option, rule] of [
    ["B, on, on, off, off", "Shift left"],
    ["A, on, on, off, on", "Reverse the order"],
    ["C, on, off, off, off", "Flip the last lamp"],
  ]) {
    await tabTo(page, game.getByRole("button", { name: `Option ${option}` }));
    await page.keyboard.press("Enter");
    const result = game.getByRole("heading", { name: `Correct! ${rule}.` });
    await expect(result).toBeFocused();
    for (const button of await game.getByRole("button", { name: /^Option / }).all()) {
      await expect(button).toBeDisabled();
    }
    await page.keyboard.press("Tab");
    await expect(game.getByRole("button", { name: rule === "Flip the last lamp" ? "Play again" : "Next puzzle" })).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(game.getByText("Puzzle 1 of 3")).toBeVisible();
  await expect(game.getByText("Show hint")).toBeVisible();
  await expect(game.getByRole("status")).toBeEmpty();
  await page.keyboard.press("Escape");
  await monitor.click();
  await expect(game).toBeVisible();
  await game.getByRole("button", { name: "Close" }).click();
  await expect(monitor).toBeFocused();
  const before = Number(await player.getAttribute("data-y"));
  await page.keyboard.press("s");
  await expect(scene).toBeFocused();
  await expect.poll(async () => Number(await player.getAttribute("data-y"))).toBeGreaterThan(before);
});

test.describe("touch", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("mobile Night targets are distinct and the puzzle can be solved by touch", async ({ page }, info) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(position => sessionStorage.setItem("ivector-position-v1", JSON.stringify({ version: 1, ...position, facing: "up" })), deskFront);
    await page.goto("/virtual-lab/");
    const monitor = page.getByRole("button", { name: "Inspect Signal Box" });
    const guide = page.getByRole("button", { name: "Talk to Research Guide" }).first();
    await expect(monitor).toHaveAttribute("aria-disabled", "false");
    const tap = (target: Locator) => target.tap();
    const monitorBox = (await monitor.boundingBox())!;
    const guideBox = (await guide.boundingBox())!;
    expect(monitorBox.width).toBeGreaterThanOrEqual(44);
    expect(monitorBox.x + monitorBox.width).toBeLessThanOrEqual(guideBox.x);
    await tap(page.getByRole("switch", { name: "Dark mode" }));
    const scene = page.getByRole("group", { name: "Walk around the lab" });
    const prompt = scene.getByText("Tap monitor to play", { exact: true });
    await expect(prompt).toBeVisible();
    const promptBox = (await prompt.boundingBox())!;
    expect(promptBox.y).toBeGreaterThan(monitorBox.y + monitorBox.height);
    const peopleSign = (await scene.getByText("People", { exact: true }).boundingBox())!;
    expect(promptBox.y + promptBox.height).toBeLessThanOrEqual(peopleSign.y);
    await scene.screenshot({ path: info.outputPath("signal-prompt-mobile.png") });
    await tap(monitor.getByText("Signal Box", { exact: true }));
    const game = page.getByRole("dialog", { name: "The Signal Box" });
    const answers = game.getByRole("button", { name: /^Option / });
    for (const answer of await answers.all()) {
      const box = (await answer.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    expect(await game.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath("signal-box-night-mobile.png") });
    await tap(game.getByRole("button", { name: /^Option B,/ }));
    const result = game.getByRole("heading", { name: "Correct! Shift left." });
    await expect(result).toBeVisible();
    expect(await game.evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
    await tap(game.getByRole("button", { name: "Close" }));
    await expect(monitor).toBeFocused();
    await tap(monitor);
    await expect(result).toBeVisible();
    await expect(game.getByRole("button", { name: /^Option B,/ })).toBeDisabled();

    for (const [width, atmosphere] of [[320, "day"], [1280, "night"]] as const) {
      await tap(game.getByRole("button", { name: "Close" }));
      await page.setViewportSize({ width, height: 780 });
      await tap(page.getByRole("switch", { name: "Dark mode" }));
      await expect(page.locator("html")).toHaveAttribute("data-atmosphere", atmosphere);
      await tap(monitor);
      expect(await game.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
      expect((await new AxeBuilder({ page }).include("dialog[open]").analyze()).violations).toEqual([]);
    }
  });
});
