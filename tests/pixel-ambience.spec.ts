import { expect, test, type Page } from "@playwright/test";
import { movementSpeed, spawn, type Point } from "../src/app/virtual-lab/scene-data";
import { dailyBoard, rotate } from "../game/model";

const roomPositions = {
  People: { x: 96, y: 105 },
  Publications: { x: 148, y: 120 },
};

test("daylight at phone size follows the cloud on the artwork grid", async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/");
  const artwork = page.locator("[data-artwork='workspace']");
  await artwork.scrollIntoViewIfNeeded();
  const dayLight = artwork.locator("[clip-path='url(#desk-top)'] path").first();
  const cloud = artwork.locator(".pixel-cloud");
  await expect(dayLight).toHaveCSS("animation-duration", "4s");
  const offsets = await Promise.all([cloud, dayLight].map(element => element.evaluate(node => {
    const animation = node.getAnimations()[0];
    animation.pause();
    return [0, 500, 1500, 2500, 3500, 4000].map(time => {
      animation.currentTime = time;
      return new DOMMatrixReadOnly(getComputedStyle(node).transform).m41;
    });
  })));
  expect(offsets).toEqual([[0, 0, 1, 2, 3, 4], [0, 0, 1, 2, 3, 4]]);
  await artwork.screenshot({ path: info.outputPath("day-desk-320.png") });
});

test("the Night lamp settles on interruption and does not replay", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByRole("switch", { name: "Night atmosphere" });
  const workspace = page.locator("[data-lamp-state]");
  await toggle.click();
  await expect(workspace).toHaveAttribute("data-lamp-state", "running");
  const lamp = workspace.locator("[clip-path='url(#desk-top)'] path").last();
  await expect(lamp).toHaveCSS("animation-duration", "1.2s");
  await toggle.click();
  await expect(workspace).toHaveAttribute("data-lamp-state", "settled");
  await toggle.click();
  await expect(lamp).toHaveCSS("opacity", "1");
  await expect(lamp).toHaveCSS("animation-name", "none");
});

async function restoreRoom(page: Page, position: Point) {
  await page.addInitScript(point => {
    sessionStorage.setItem("ivector-position-v1", JSON.stringify({ ...point, version: 1, facing: "down" }));
  }, position);
  await page.goto("/virtual-lab/");
}

test("a saved People room plays once and a guide dialogue settles it", async ({ page }) => {
  await page.clock.install();
  await restoreRoom(page, roomPositions.People);
  const scene = page.getByRole("group", { name: "Walk around the lab" });
  const art = scene.locator("[data-artwork='lab-map']");
  await expect(art).toHaveAttribute("data-room-ambience", "People");
  await expect.poll(() => art.evaluate(svg => svg.getAnimations({ subtree: true }).length)).toBe(2);
  await page.keyboard.press("e");
  await expect(page.getByRole("dialog", { name: "People Guide" })).toBeVisible();
  await expect(art).not.toHaveAttribute("data-room-ambience");
  await page.keyboard.press("Escape");
  await expect(scene).toBeFocused();
  await expect(art).not.toHaveAttribute("data-room-ambience");
  await page.getByRole("button", { name: "Return to entrance" }).click();
  const route = [{ x: 120, y: 98 }, { x: 96, y: 98 }];
  let position = spawn;
  for (const point of route) {
    const delta = { x: point.x - position.x, y: point.y - position.y };
    const key = delta.x ? "a" : "s";
    await page.keyboard.down(key);
    await page.clock.runFor(Math.hypot(delta.x, delta.y) / movementSpeed * 1000);
    await page.keyboard.up(key);
    position = point;
  }
  await expect(page.getByRole("status")).toHaveText("People");
  await expect(art).not.toHaveAttribute("data-room-ambience");
});

test("the Publications page turn settles on a live reduced-motion change", async ({ page }) => {
  await restoreRoom(page, roomPositions.Publications);
  const art = page.locator("[data-artwork='lab-map']");
  await expect(art).toHaveAttribute("data-room-ambience", "Publications");
  await expect.poll(() => art.evaluate(svg => svg.getAnimations({ subtree: true }).length)).toBe(3);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(art).not.toHaveAttribute("data-room-ambience");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(art).not.toHaveAttribute("data-room-ambience");
});

for (const width of [320, 768, 1280]) {
  test(`record pixel ambience at ${width} px in Day and Night`, async ({ browser, baseURL }, info) => {
    const viewport = { width, height: 900 };
    const context = await browser.newContext({
      baseURL, viewport, hasTouch: width === 320, isMobile: width === 320,
      recordVideo: { dir: info.outputPath("recording"), size: viewport },
    });
    await context.addInitScript(positions => {
      const room = new URLSearchParams(location.search).get("room");
      if (room === "People" || room === "Publications" || room === "Projects") {
        sessionStorage.setItem("ivector-position-v1", JSON.stringify({ ...positions[room], version: 1, facing: "down" }));
      }
    }, { People: { x: 96, y: 98 }, Publications: { x: 139, y: 98 }, Projects: { x: 216, y: 44 } });
    const page = await context.newPage();
    const board = dailyBoard("2026-11-01");
    await page.clock.setFixedTime(new Date("2026-11-01T04:00:00Z"));
    await page.route("**/today", route => route.fulfill({ json: { board, scores: [] } }));
    await page.route("**/start", route => route.fulfill({ json: { board, id: "review-round" } }));
    try {
      for (const lighting of ["day", "night"]) {
        await page.goto("/");
        if (lighting === "night") await page.getByRole("switch", { name: "Night atmosphere" }).click();
        await expect(page.locator("html")).toHaveAttribute("data-atmosphere", lighting);
        const artwork = page.locator("[data-artwork='workspace']");
        await artwork.scrollIntoViewIfNeeded();
        const workspace = page.locator(".workspace-ambience");
        const phase = lighting === "day" ? "data-cloud-state" : "data-lamp-state";
        await expect(workspace).toHaveAttribute(phase, "running");
        await expect(workspace).toHaveAttribute(phase, "settled", { timeout: 6000 });
        for (const room of ["People", "Publications"]) {
          await page.goto(`/virtual-lab/?room=${room}`);
          const art = page.locator("[data-artwork='lab-map']");
          await expect(art).toHaveAttribute("data-room-ambience", room);
          await art.evaluate(svg => Promise.all(svg.getAnimations({ subtree: true }).map(animation => animation.finished)));
          expect(await art.evaluate(svg => svg.getAnimations({ subtree: true }).length)).toBe(0);
        }
        await page.goto("/virtual-lab/?room=Projects");
        await page.getByRole("button", { name: "Open Light the Lab" }).click();
        const game = page.getByRole("dialog", { name: "Light the Lab" });
        await game.getByRole("button", { name: "Start puzzle" }).click();
        const source = game.locator("button[data-powered]").nth(board.source);
        for (let mask = board.tiles[board.source]; !(mask & board.sourceBit); mask = rotate(mask)) {
          await source.click();
        }
        const stripe = source.locator("[data-power-pulse]");
        await expect(stripe).toHaveCSS("animation-duration", "0.24s");
        await expect(stripe).toHaveCount(0);
      }
    } finally {
      await context.close();
    }
    await page.video()?.saveAs(info.outputPath(`pixel-ambience-${width}.webm`));
  });
}
