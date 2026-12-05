import { mockedServices } from "./fixtures/export-content";
import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { dailyBoard, power, rotate, type Board } from "../game/model";

async function mockDailyPuzzle(page: Page) {
  const board = dailyBoard();
  await page.route("**/today", (route) =>
    route.fulfill({ json: { board, scores: [] } }),
  );
  await page.route("**/start", (route) =>
    route.fulfill({ json: { board, id: "test-round" } }),
  );
}

test("book opens a keyboard accessible puzzle and restores focus", async ({
  page,
}, info) => {
  await mockDailyPuzzle(page);
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "ivector-position-v1",
      JSON.stringify({ version: 1, x: 216, y: 44, facing: "up" }),
    ),
  );
  await page.goto("/virtual-lab/");
  const launcher = page.getByRole("button", {
    name: "Open Light the Lab",
    exact: true,
  });
  await launcher.click();
  const game = page.getByRole("dialog", { name: "Light the Lab", exact: true });
  await expect(game).toBeVisible();
  await game.getByRole("button", { name: "Start puzzle" }).click();
  const tile = game.getByRole("button", { name: /Row 1, column 1/ });
  await tile.click();
  await expect(game.getByText("1 rotation", { exact: true })).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).include("dialog").analyze()).violations,
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath("light-the-lab-desktop.png") });
  await page.keyboard.press("Escape");
  await expect(game).not.toBeVisible();
  await expect(launcher).toBeFocused();
  await launcher.focus();
  await page.keyboard.press("Enter");
  await expect(game.getByText("1 rotation", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 700 });
  await expect(game).toBeVisible();
  await expect(page.locator("html")).toHaveJSProperty("scrollWidth", 320);
  expect(
    (await new AxeBuilder({ page }).include("dialog").analyze()).violations,
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath("light-the-lab-mobile.png") });
  await game.getByRole("button", { name: "Close", exact: true }).click();
  await expect(launcher).toBeFocused();
  const player = page.locator("[data-x]");
  const before = Number(await player.getAttribute("data-y"));
  await page.keyboard.press("s");
  await expect(page.getByRole("group", { name: "Walk around the lab" })).toBeFocused();
  await expect.poll(async () => Number(await player.getAttribute("data-y"))).toBeGreaterThan(before);
});

test("touch puzzle works in Night with reduced motion", async ({
  browser,
  baseURL,
}, info) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 740 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  try {
    await mockDailyPuzzle(page);
    await page.addInitScript(() =>
      sessionStorage.setItem(
        "ivector-position-v1",
        JSON.stringify({ version: 1, x: 216, y: 44, facing: "up" }),
      ),
    );
    await page.goto("/virtual-lab/");
    await page.getByRole("switch", { name: "Dark mode" }).tap();
    await page
      .getByRole("button", { name: "Open Light the Lab", exact: true })
      .tap();
    const game = page.getByRole("dialog", {
      name: "Light the Lab",
      exact: true,
    });
    await expect(game).toBeVisible();
    await game.getByRole("button", { name: "Start puzzle" }).tap();
    await game.getByRole("button", { name: /Row 1, column 1/ }).tap();
    await expect(game.getByText("1 rotation", { exact: true })).toBeVisible();
    expect(
      (await new AxeBuilder({ page }).include("dialog").analyze()).violations,
    ).toEqual([]);
    await page.screenshot({
      path: info.outputPath("light-the-lab-night-mobile.png"),
    });
    await game.getByRole("button", { name: "Close", exact: true }).tap();
    await expect(game).not.toBeVisible();
  } finally {
    await context.close();
  }
});

test("book requires walking into reach and opens with E", async ({ page }) => {
  await mockDailyPuzzle(page);
  await page.goto("/virtual-lab/");
  const book = page.getByRole("button", {
    name: "Open Light the Lab",
    exact: true,
  });
  await expect(book).toHaveAttribute("aria-disabled", "true");
  await book.click({ force: true });
  await expect(
    page.getByRole("dialog", { name: "Light the Lab" }),
  ).not.toBeVisible();
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "ivector-position-v1",
      JSON.stringify({ version: 1, x: 216, y: 44, facing: "up" }),
    ),
  );
  await page.reload();
  await expect(book).toHaveAttribute("aria-disabled", "false");
  await page.getByRole("group", { name: "Walk around the lab" }).focus();
  await page.keyboard.press("e");
  await expect(
    page.getByRole("dialog", { name: "Light the Lab" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("group", { name: "Walk around the lab" }),
  ).toBeFocused();
});

function solutionFor(board: Board) {
  const paths: number[][] = [];
  function walk(path: number[]) {
    const last = path.at(-1)!;
    if (last === board.sink) {
      paths.push(path);
      return;
    }
    for (const next of [last - 4, last + 1, last + 4, last - 1])
      if (
        next >= 0 &&
        next < 16 &&
        !path.includes(next) &&
        Math.abs((next % 4) - (last % 4)) +
          Math.abs(Math.floor(next / 4) - Math.floor(last / 4)) ===
          1
      )
        walk([...path, next]);
  }
  walk([board.source]);
  let solution: number[] | undefined;
  for (const path of paths) {
    const moves: number[] = [];
    let valid = true;
    for (let i = 0; i < path.length; i++) {
      const cell = path[i],
        before = i ? path[i - 1] : -1,
        after = i < path.length - 1 ? path[i + 1] : 16;
      const bit = (n: number) =>
        n === -1
          ? board.sourceBit
          : n === 16
            ? board.sinkBit
            : n === cell - 4
              ? 1
              : n === cell + 1
                ? 2
                : n === cell + 4
                  ? 4
                  : 8;
      const required = bit(before) | bit(after);
      let mask = board.tiles[cell],
        turn = 0;
      while ((mask & required) !== required && turn < 4) {
        mask = rotate(mask);
        turn++;
      }
      if (turn === 4) {
        valid = false;
        break;
      }
      moves.push(...Array(turn).fill(cell));
    }
    if (valid && (!solution || moves.length < solution.length))
      solution = moves;
  }

  return solution!;
}

for (const eligible of [true, false])
  test(`winning locks the board and nickname eligibility is ${eligible}`, async ({
    page,
  }, info) => {
    test.skip(!mockedServices, "Run the fixture export to exercise ranked scores.");
    const board = dailyBoard("2026-11-01");
    if (!eligible) await page.setViewportSize({ width: 320, height: 740 });
    await page.clock.setFixedTime(new Date("2026-11-01T04:00:00Z"));
    await page.route("**/today", (route) =>
      route.fulfill({ json: { board, scores: [] } }),
    );
    await page.route("**/start", route => route.fulfill({ json: { id: "test-round", board, scores: [] } }));
    let finishAttempts = 0;
    await page.route("**/finish", (route) =>
      eligible && finishAttempts++ === 0
        ? route.fulfill({
            status: 503,
            json: { error: "Temporary verification failure" },
          })
        : route.fulfill({
            json: { seconds: 12, eligible, rank: eligible ? 1 : 6, scores: [] },
          }),
    );
    await page.addInitScript(() =>
      sessionStorage.setItem(
        "ivector-position-v1",
        JSON.stringify({ version: 1, x: 216, y: 44, facing: "up" }),
      ),
    );
    await page.goto("/virtual-lab/");
    await page
      .getByRole("button", { name: "Open Light the Lab", exact: true })
      .click();
    const game = page.getByRole("dialog", {
      name: "Light the Lab",
      exact: true,
    });
    const started = page.waitForResponse("**/_test/game/start");
    await game.getByRole("button", { name: "Start puzzle" }).click();
    expect((await started).ok()).toBe(true);
    const tiles = game.locator("button[data-powered]");
    const solution = solutionFor(board);
    const masks = [...board.tiles];
    let powered = power(board, masks).powered;
    for (const index of solution) {
      masks[index] = rotate(masks[index]);
      const nextPower = power(board, masks).powered;
      const expectedPulse = [...nextPower].filter(tile => !powered.has(tile)).sort((a, b) => a - b);
      await tiles.nth(index).click();
      expect(await tiles.evaluateAll(nodes => nodes.flatMap((tile, index) =>
        tile.querySelector("[data-power-pulse]") ? [index] : [],
      ))).toEqual(expectedPulse);
      powered = nextPower;
    }
    await expect(
      game.getByRole("heading", { name: "Lamp lit!", exact: true }),
    ).toBeFocused();
    for (const tile of await tiles.all()) await expect(tile).toBeDisabled();
    if (eligible)
      await game.getByRole("button", { name: "Retry verification" }).click();
    const nickname = game.getByRole("textbox", { name: "Nickname" });
    await expect(nickname).toHaveCount(eligible ? 1 : 0);
    await expect(game.getByText(/Lamp lit!/i)).toHaveCount(1);
    const result = game.getByRole("region", { name: "Lamp lit!" });
    await expect(result).toContainText(new RegExp(`${solution.length} rotations`));
    await expect(result).toContainText("12 seconds");
    if (!eligible)
      await expect(result.getByRole("button", { name: "Play again" })).toBeInViewport({ ratio: 1 });
    if (eligible) {
      const player = page.locator("[data-x][data-y]");
      const position = () => player.evaluate(el => [el.getAttribute("data-x"), el.getAttribute("data-y")]);
      const beforeTyping = await position();
      await nickname.pressSequentially("Test");
      await expect(nickname).toHaveValue("Test");
      expect(await position()).toEqual(beforeTyping);
      await expect(nickname).toBeVisible();
      expect((await nickname.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(
        (await new AxeBuilder({ page }).include("dialog").analyze()).violations,
      ).toEqual([]);
      const boardBox = (await tiles.nth(3).boundingBox())!;
      expect((await nickname.boundingBox())!.x).toBeGreaterThan(
        boardBox.x + boardBox.width,
      );
      await game.screenshot({ path: info.outputPath("result-desktop.png") });
    }
    await page.keyboard.press("Escape");
    await page
      .getByRole("button", { name: "Open Light the Lab", exact: true })
      .click();
    await expect(tiles.first()).toBeDisabled();
    await expect(game.locator("[data-power-pulse]")).toHaveCount(0);
    await page.setViewportSize({ width: 320, height: 740 });
    await game.getByRole("tab", { name: "Top 5", exact: true }).click();
    await expect(
      game.getByRole("heading", { name: "Top 5", exact: true }),
    ).toBeVisible();
    await game.getByRole("tab", { name: "Game", exact: true }).click();
    await expect(tiles.first()).toBeDisabled();
    if (eligible) {
      await expect(nickname).toHaveValue("Test");
      await page.route("**/submit", (route) =>
        route.fulfill({
          json: {
            accepted: true,
            rank: 1,
            scores: [
              {
                id: "test-round",
                nickname: "Test",
                moves: solution.length,
                seconds: 12,
                rank: 1,
              },
            ],
          },
        }),
      );
      await expect(game.getByRole("button", { name: "Play again" })).toBeInViewport({ ratio: 1 });
      await expect(game.getByRole("button", { name: "Submit score" })).toBeInViewport({ ratio: 1 });
      await game.screenshot({ path: info.outputPath("result-mobile.png") });
      await game.getByRole("button", { name: "Submit score" }).click();
      await expect(
        game.getByRole("tab", { name: "Top 5", exact: true }),
      ).toHaveAttribute("aria-selected", "true");
      await expect(game.locator('tr[data-own="true"]')).toContainText("Test");
      await expect(game.getByRole("status").filter({ hasText: /posted/i })).toBeVisible();
      await expect(game.getByRole("tab", { name: "Top 5", exact: true })).toBeFocused();
      expect(
        (await new AxeBuilder({ page }).include("dialog").analyze()).violations,
      ).toEqual([]);
      await game.screenshot({ path: info.outputPath("posted-mobile.png") });
      await page.setViewportSize({ width: 1280, height: 800 });
      await expect(result).toBeVisible();
      await expect(tiles.first()).toBeDisabled();
      await expect(game.getByRole("button", { name: "Play again" })).toBeVisible();
      await game.screenshot({ path: info.outputPath("posted-desktop.png") });
    }
  });

test("practice excludes a failed start wait and replay refreshes scores after Taipei midnight", async ({ page }) => {
  test.skip(!mockedServices, "Run the fixture export to exercise the service fallback.");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.setFixedTime(new Date("2026-11-01T15:59:58Z"));
  const first = dailyBoard("2026-11-01");
  const second = dailyBoard("2026-11-02");
  const score = (nickname: string) => [{ id: nickname, nickname, moves: 9, seconds: 5, rank: 1 }];
  await page.route("**/_test/game/today", route => route.fulfill({ json: { board: first, scores: score("Before midnight") } }));
  let startCount = 0;
  await page.route("**/_test/game/start", async route => {
    if (++startCount === 1) {
      await page.evaluate(() => Object.defineProperty(performance, "now", { configurable: true, value: () => 11_000 }));
      return route.fulfill({ status: 503, json: { error: "Fixture service unavailable" } });
    }
    return route.fulfill({ json: { id: "next-round", board: second, scores: score("After midnight") } });
  });
  await page.addInitScript(() => {
    sessionStorage.setItem("ivector-position-v1", JSON.stringify({ version: 1, x: 216, y: 44, facing: "up" }));
    Object.defineProperty(performance, "now", { configurable: true, value: () => 1_000 });
  });
  await page.goto("/virtual-lab/");
  const book = page.getByRole("button", { name: "Open Light the Lab", exact: true });
  await book.click();
  const game = page.getByRole("dialog", { name: "Light the Lab", exact: true });
  await expect(game.getByText("Before midnight", { exact: true })).toBeVisible();
  await game.getByRole("button", { name: "Start puzzle" }).click();
  await expect(game.getByText(/Unranked practice/)).toBeVisible();
  const tiles = game.locator("button[data-powered]");
  await expect(tiles.first()).toBeEnabled();
  await page.evaluate(() => Object.defineProperty(performance, "now", { configurable: true, value: () => 13_000 }));
  for (const index of solutionFor(first)) await tiles.nth(index).click();
  await expect(game.getByRole("region", { name: "Lamp lit!" })).toContainText(/2\s*seconds/);
  await expect(game.getByRole("textbox", { name: "Nickname" })).toHaveCount(0);
  await page.clock.setFixedTime(new Date("2026-11-01T16:00:02Z"));
  await page.keyboard.press("Escape");
  await book.click();
  await expect(game.locator("header time")).toHaveAttribute("datetime", first.day);
  await expect(game.getByText("Before midnight", { exact: true })).toBeVisible();
  await game.getByRole("button", { name: "Play again" }).click();
  await expect(game.locator("header time")).toHaveAttribute("datetime", second.day);
  await expect(game.getByText("After midnight", { exact: true })).toBeVisible();
  await expect(game.getByText("Before midnight", { exact: true })).toHaveCount(0);
});

test("workbench fits responsive widths with the score panel on the right", async ({
  page,
}, info) => {
  await mockDailyPuzzle(page);
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "ivector-position-v1",
      JSON.stringify({ version: 1, x: 216, y: 44, facing: "up" }),
    ),
  );
  for (const night of [false, true])
    for (const width of [320, 767, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/virtual-lab/");
      const toggle = page.getByRole("switch", { name: "Dark mode" });
      if ((await toggle.getAttribute("aria-checked")) !== String(night))
        await toggle.click();
      await page
        .getByRole("button", { name: "Open Light the Lab", exact: true })
        .click();
      const game = page.getByRole("dialog", {
        name: "Light the Lab",
        exact: true,
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      expect(await game.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
      const firstTile = (await game.locator("button[data-powered]").first().boundingBox())!;
      expect(firstTile.width).toBeGreaterThanOrEqual(44);
      expect(firstTile.height).toBeGreaterThanOrEqual(44);
      if (width >= 768) {
        const boardRight = (await game.locator("button[data-powered]").nth(3).boundingBox())!;
        const scores = (await game.locator("#panel-scores").boundingBox())!;
        expect(scores.x).toBeGreaterThan(boardRight.x + boardRight.width);
        await expect(
          game.getByRole("heading", { name: "Top 5", exact: true }),
        ).toBeVisible();
      } else {
        await game.getByRole("tab", { name: "Top 5", exact: true }).click();
        await expect(
          game.getByRole("heading", { name: "Top 5", exact: true }),
        ).toBeVisible();
        await page.keyboard.press("ArrowLeft");
        await expect(
          game.getByRole("tab", { name: "Game", exact: true }),
        ).toBeFocused();
      }
      expect(
        (await new AxeBuilder({ page }).include("dialog").analyze()).violations,
      ).toEqual([]);
      if (width === 320 || width === 1280)
        await page.screenshot({
          path: info.outputPath(
            `workbench-${night ? "night" : "day"}-${width}.png`,
          ),
        });
    }
});
