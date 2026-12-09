import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { cleanMemberDraft, profileDraftExamples, seedEntries, validateDraft, validatePublish, type CmsEntry } from "../cms/model";
import { mockedServices } from "./fixtures/export-content";

test("dashboard exports no draft data and explains missing activation", async ({ page, request }) => {
  await page.goto("/dashboard/");
  await expect(page.getByRole("heading", { name: "Staff dashboard", exact: true })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  const html = await (await request.get("/dashboard/")).text();
  expect(html).not.toContain("sourceNote");
  expect(html).not.toContain("publishedOrder");
  if (await page.getByRole("button", { name: "Sign in", exact: true }).isDisabled()) {
    await expect(page.getByText("Staff sign-in is not connected yet.", { exact: false })).toBeVisible();
    await expect(page.getByLabel("Username", { exact: true })).toBeDisabled();
    await expect(page.getByLabel("Password", { exact: true })).toBeDisabled();
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("dashboard login fits narrow screens and both themes", async ({ page }) => {
  for (const width of [320, 767, 768, 896, 1152, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/dashboard/");
    for (const theme of ["day", "night"]) {
      await page.evaluate(value => document.documentElement.dataset.atmosphere = value, theme);
      await expect(page.getByRole("heading", { name: "Staff dashboard", exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  }
});

async function mockCMS(page: Page) {
  let signedIn = false;
  const state = { entries: structuredClone(seedEntries), supportsAlternateName: true, failSave: false, expired: false, recoveryRequested: false, reset: false,
    deleteRequests: [] as { id: string; revision: number; unlink?: boolean }[], failRefreshAfterDelete: false };
  const origin = new URL(test.info().project.use.baseURL ?? "http://127.0.0.1:4173").origin;
  const headers = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true", "Access-Control-Expose-Headers": "set-auth-jwt", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS" };
  const payload = Buffer.from(JSON.stringify({ sub: "fixture-owner", exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  const token = `${Buffer.from('{"alg":"EdDSA"}').toString("base64url")}.${payload}.fixture`;
  const user = { id: "fixture-owner", name: "iVector", email: "611521418@gms.ndhu.edu.tw", emailVerified: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  const session = { id: "fixture-session", userId: user.id, token, expiresAt: new Date(Date.now() + 3600_000).toISOString(), createdAt: user.createdAt, updatedAt: user.updatedAt };
  await page.route("https://cms-auth.example.test/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (path.endsWith("/sign-in/email")) {
      if (route.request().postDataJSON().password === "incorrect-fixture-password") return route.fulfill({ status: 401, headers, json: { message: "Invalid credentials", code: "INVALID_EMAIL_OR_PASSWORD" } });
      signedIn = true;
      return route.fulfill({ headers, json: { user, token, redirect: false } });
    }
    if (path.endsWith("/sign-out")) { signedIn = false; return route.fulfill({ headers, json: { success: true } }); }
    if (path.endsWith("/request-password-reset")) { state.recoveryRequested = true; return route.fulfill({ headers, json: { status: true } }); }
    if (path.endsWith("/reset-password")) { state.reset = true; return route.fulfill({ headers, json: { status: true } }); }
    return route.fulfill({ headers: { ...headers, "set-auth-jwt": token }, json: signedIn ? { session, user } : null });
  });
  await page.route("https://cms-api.example.test/**", async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (!signedIn || state.expired) return route.fulfill({ status: 401, headers, json: { error: "Unauthorized" } });
    if (path === "/entries" && method === "GET") {
      if (state.failRefreshAfterDelete && state.deleteRequests.length) {
        return route.fulfill({ status: 503, headers, json: { error: "Fixture refresh failed." } });
      }
      return route.fulfill({ headers, json: {
        entries: state.entries.map(entry => entry.kind === "person" ? { ...entry, draft: cleanMemberDraft(entry.id, entry.draft) } : entry),
        assets: [], supportsAlternateName: state.supportsAlternateName || undefined,
      } });
    }
    if (path.endsWith("/url") && method === "GET") return route.fulfill({ headers, json: { url: "/art/workspace.svg" } });
    if (state.failSave) return route.fulfill({ status: 409, headers, json: { error: "The record changed. Reload the saved version before trying again." } });
    const body = route.request().postDataJSON();
    if (method === "POST" && path === "/entries") {
      const entry: CmsEntry = { ...body, revision: 1, published: null, publishedOrder: null, updatedAt: new Date().toISOString() };
      state.entries.push(entry);
      return route.fulfill({ status: 201, headers, json: { entry } });
    }
    const id = decodeURIComponent(path.split("/")[2]);
    const entry = state.entries.find(item => item.id === id)!;
    if (method === "DELETE") {
      state.deleteRequests.push({ id, revision: body.revision, unlink: body.unlink });
      state.entries = state.entries.filter(item => item.id !== id);
      return route.fulfill({ headers, json: { ok: true } });
    }
    if (path.endsWith("/publish")) {
      if (entry.kind === "person") entry.draft = cleanMemberDraft(entry.id, entry.draft);
      try { validatePublish(entry); }
      catch (error) { return route.fulfill({ status: 422, headers, json: { error: (error as Error).message } }); }
      entry.published = structuredClone(entry.draft); entry.publishedOrder = entry.order;
    }
    else if (path.endsWith("/unpublish")) { entry.published = null; entry.publishedOrder = null; }
    else Object.assign(entry, { ...body, draft: validateDraft(entry.kind, body.draft) });
    entry.revision += 1;
    return route.fulfill({ headers, json: { entry } });
  });
  return state;
}

async function login(page: Page) {
  await page.goto("/dashboard/");
  await page.getByLabel("Password", { exact: true }).fill("fixture-only-password-not-live");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Signed in as", { exact: false })).toBeVisible();
}

test.describe("configured dashboard with mocked services", () => {
  test.skip(!mockedServices, "Run the test export with CMS_UI_MOCK=1.");

  test("new student IDs survive retries and only student roles can be selected", async ({ page }) => {
    await mockCMS(page);
    await login(page);
    await page.getByRole("button", { name: "People", exact: true }).click();
    await expect(page.getByLabel("Role", { exact: true })).toHaveValue("Professor");
    await expect(page.getByLabel("Role", { exact: true })).toHaveAttribute("readonly", "");
    await expect(page.getByRole("button", { name: "Delete member" })).toHaveCount(0);
    await page.getByRole("button", { name: "Add record" }).click();
    const id = page.getByLabel("Record ID", { exact: true });
    await expect(id).toHaveCount(0);
    const name = page.getByLabel("Name", { exact: true });
    await expect(name).toHaveValue("");
    await expect(name).toHaveAttribute("required", "");
    await expect(page.getByLabel("Verified source note")).toHaveCount(0);
    await expect(page.locator('label').filter({ has: name })).toContainText("Name *");
    const role = page.getByRole("combobox", { name: "Role", exact: true });
    await expect(role.getByRole("option")).toHaveText(["Select a student role", "PhD Student", "Master’s Student", "Undergraduate Student"]);

    const sentIds: string[] = [];
    await page.route("https://cms-api.example.test/entries", async route => {
      if (route.request().method() !== "POST") return route.fallback();
      sentIds.push(route.request().postDataJSON().id);
      if (sentIds.length === 1) return route.fulfill({
        status: 503,
        headers: { "Access-Control-Allow-Origin": "*" },
        json: { error: "Retry this fixture save." },
      });
      return route.fallback();
    });
    const save = page.getByRole("button", { name: "Save draft", exact: true });
    await save.click();
    await expect(name).toBeFocused();
    await expect(name).toHaveAccessibleDescription("Name is required.");
    await expect(role).toHaveAccessibleDescription("Role is required.");
    expect(sentIds).toHaveLength(0);
    await name.fill("Fixture student");
    await role.selectOption("PhD Student");
    await page.getByRole("combobox", { name: "Status" }).selectOption("active");
    await save.click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Retry this fixture save.");
    await expect(name).toHaveValue("Fixture student");
    await save.click();
    await expect(page.getByRole("status").filter({ hasText: "Draft saved" })).toBeVisible();
    await expect(id).toHaveValue(sentIds[0]);
    expect(sentIds[0]).toMatch(/^[\da-f-]{36}$/);
    expect(sentIds[1]).toBe(sentIds[0]);

    await page.getByRole("button", { name: "Add record" }).click();
    await name.fill("Another fixture student");
    await role.selectOption("Master’s Student");
    await save.click();
    await expect(page.getByRole("status").filter({ hasText: "Draft saved" })).toBeVisible();
    await expect(id).toHaveValue(sentIds[2]);
    expect(sentIds[2]).not.toBe(sentIds[0]);
  });

  test("student deletion names the member, can be canceled, and refreshes the dashboard", async ({ page }) => {
    const state = await mockCMS(page);
    const student = state.entries.find(entry => entry.id === "611521418")!;
    student.published = { ...student.draft };
    await login(page);
    await page.getByRole("button", { name: "People", exact: true }).click();
    await page.getByRole("button", { name: /Felix Ferdinand/ }).click();
    const remove = page.getByRole("button", { name: "Delete member" });
    const unpublish = page.getByRole("button", { name: "Unpublish", exact: true });
    for (const theme of ["day", "night"]) {
      await page.evaluate(value => document.documentElement.dataset.atmosphere = value, theme);
      await expect(remove).toHaveCSS("background-color", "rgb(134, 42, 55)");
      const first = (await unpublish.boundingBox())!;
      const second = (await remove.boundingBox())!;
      expect(second.x - (first.x + first.width)).toBeGreaterThanOrEqual(12);
    }
    await page.setViewportSize({ width: 320, height: 900 });
    await expect(remove).toBeVisible();
    let message = "";
    page.once("dialog", async dialog => { message = dialog.message(); await dialog.dismiss(); });
    await remove.focus();
    await page.keyboard.press("Enter");
    await expect(remove).toBeVisible();
    expect(message).toMatch(/Felix Ferdinand.*removes links to it.*published records/);
    expect(state.entries).toContain(student);
    const refresh = page.waitForResponse(response => response.url() === "https://cms-api.example.test/entries" && response.request().method() === "GET");
    page.once("dialog", dialog => dialog.accept());
    await remove.click();
    await refresh;
    await expect(page.getByRole("status").filter({ hasText: "Member deleted" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Felix Ferdinand/ })).toHaveCount(0);
  });

  for (const published of [false, true]) {
    test(`deletes a ${published ? "published project" : "project draft"} in one step`, async ({ page }) => {
      const state = await mockCMS(page);
      const draft = { title: "Fixture project to delete", description: "Saved project summary" };
      const target: CmsEntry = {
        ...state.entries[0], id: "delete-fixture", kind: "project", order: 1, draft,
        published: published ? draft : null, publishedOrder: published ? 1 : null, revision: 3,
      };
      state.entries.push(target);
      if (published) state.entries.push({ ...target, id: "next-fixture", order: 2, draft: { ...draft, title: "Next project" } });
      await login(page);
      await page.getByRole("button", { name: "Projects", exact: true }).click();
      const remove = page.getByRole("button", { name: published ? "Delete record" : "Delete draft", exact: true });
      const title = page.getByRole("textbox", { name: /^Title/ });
      await title.fill("Unsaved replacement title");
      const confirm = page.waitForEvent("dialog");
      const click = remove.click();
      const dialog = await confirm;
      expect(dialog.message()).toMatch(/Fixture project to delete.*removes links.*drafts and published records.*unsaved edits/);
      await dialog.dismiss();
      await click;
      await expect(title).toHaveValue("Unsaved replacement title");
      expect(state.deleteRequests).toHaveLength(0);

      const refreshed = page.waitForResponse(response => response.url() === "https://cms-api.example.test/entries" && response.request().method() === "GET");
      page.once("dialog", dialog => dialog.accept());
      await remove.click();
      await refreshed;
      expect(state.deleteRequests).toEqual([{ id: target.id, revision: 3, unlink: true }]);
      await expect(page.getByRole("status").filter({ hasText: published ? "Record deleted" : "Draft deleted" })).toBeVisible();
      if (published) await expect(title).toHaveValue("Next project");
      else await expect(page.getByText("No records in this section.")).toBeVisible();
    });
  }

  test("a failed refresh reports that deletion already succeeded", async ({ page }) => {
    const state = await mockCMS(page);
    state.failRefreshAfterDelete = true;
    await login(page);
    await page.getByRole("button", { name: "People", exact: true }).click();
    await page.getByRole("button", { name: /Felix Ferdinand/ }).click();
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: "Delete member" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Member deleted. Reload the dashboard" })).toBeVisible();
    expect(state.deleteRequests).toHaveLength(1);
    await expect(page.getByRole("button", { name: /Felix Ferdinand/ })).toHaveCount(0);
  });

  test("unpublish confirms with touch and reports the result beside the action", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, hasTouch: true, viewport: { width: 320, height: 800 } });
    try {
      const page = await context.newPage();
      const state = await mockCMS(page);
      const student = state.entries.find(entry => entry.id === "611521418")!;
      student.published = { ...student.draft };
      await login(page);
      await page.getByRole("button", { name: "People", exact: true }).tap();
      await page.getByRole("button", { name: /Felix Ferdinand/ }).tap();
      await page.getByRole("switch", { name: "Dark mode" }).tap();
      const unpublish = page.getByRole("button", { name: "Unpublish", exact: true });
      await expect(unpublish).toHaveCSS("color", "rgb(255, 175, 181)");
      page.once("dialog", dialog => dialog.dismiss());
      await unpublish.tap();
      expect(student.published).not.toBeNull();
      page.once("dialog", dialog => dialog.accept());
      await unpublish.tap();
      await expect(page.getByRole("status").filter({ hasText: "Unpublished for the next website build." })).toBeInViewport();
      expect(student.published).toBeNull();
    } finally { await context.close(); }
  });

  test("protects unsaved edits from same-tab site links", async ({ page }) => {
    await mockCMS(page);
    await login(page);
    const introduction = page.getByRole("textbox", { name: "Introduction", exact: true });
    await introduction.fill("Keep this unsaved text");
    const logo = page.getByRole("banner").getByRole("link", { name: "iVector Lab" });
    const messages: string[] = [];
    let discard = false;
    page.on("dialog", async dialog => {
      messages.push(dialog.message());
      await (discard ? dialog.accept() : dialog.dismiss());
    });
    await logo.click();
    await expect(page).toHaveURL(/\/dashboard\/$/);
    await expect(introduction).toHaveValue("Keep this unsaved text");
    await page.setViewportSize({ width: 390, height: 840 });
    await page.getByText("Menu", { exact: true }).click();
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "About", exact: true }).click();
    await expect(introduction).toHaveValue("Keep this unsaved text");
    discard = true;
    await page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "People" }).click();
    await expect(page).toHaveURL(/\/people\/$/);
    expect(messages).toEqual(Array(3).fill("Discard unsaved changes?"));
  });

  test("requires fresh image permission after replacement and preserves it on upload failure", async ({ page }) => {
    const state = await mockCMS(page);
    const about = state.entries.find(entry => entry.kind === "about")!;
    Object.assign(about.draft, { photoId: "first-photo", photoAlt: "First photo", photoSource: "Original credit", photoSourceUrl: "https://photo.example.test/", photoPermission: "Original permission" });
    let failUpload = true;
    await page.route("https://cms-api.example.test/assets", route => {
      const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization,Content-Type", "Access-Control-Allow-Methods": "POST,OPTIONS" };
      return route.request().method() === "OPTIONS" ? route.fulfill({ status: 204, headers }) : route.fulfill({
        status: failUpload ? 422 : 201, headers,
        json: failUpload ? { error: "Fixture upload failed" } : { asset: { id: "second-photo", width: 100, height: 100 } },
      });
    });
    await login(page);
    await page.getByRole("button", { name: "About", exact: true }).click();
    const upload = page.getByLabel("Upload image", { exact: true });
    const image = { name: "fixture.png", mimeType: "image/png", buffer: Buffer.from("Mocked upload") };
    const alt = page.getByLabel("Image description (alt text)", { exact: true });
    const approval = page.getByRole("checkbox", { name: "I own this image or have permission to publish it." });
    await expect(approval).toBeChecked();
    await upload.setInputFiles(image);
    await expect(page.getByText("Fixture upload failed", { exact: true })).toBeVisible();
    await expect(alt).toHaveValue("First photo");
    await expect(approval).toBeChecked();
    failUpload = false;
    await upload.setInputFiles(image);
    await expect(page.getByText("Image uploaded.", { exact: false })).toBeVisible();
    await expect(alt).toHaveValue("");
    await expect(approval).not.toBeChecked();
    await expect(page.getByLabel("Image source", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(alt).toBeFocused();
    await expect(approval).toHaveAccessibleDescription("Confirm you have permission to publish this image.");
    await alt.fill("Second photo");
    await approval.check();
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved.", { exact: false })).toBeVisible();
    expect(about.draft.photoId).toBe("second-photo");
    expect(about.draft.photoApprovedId).toBe("second-photo");
    await page.getByRole("button", { name: "Remove image" }).click();
    await expect(alt).toHaveCount(0);
    await expect(approval).toHaveCount(0);
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved.", { exact: false })).toBeVisible();
    expect(about.draft.photoId).toBeUndefined();
  });

  test("phone record selection brings the editor into focus", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    const state = await mockCMS(page);
    state.supportsAlternateName = false;
    await login(page);
    await page.getByRole("button", { name: "People", exact: true }).click();
    const records = page.getByRole("complementary", { name: "People records" });
    const record = records.getByRole("button", { name: /Felix Ferdinand/ });
    await record.click();
    await expect(page.getByLabel("Alternate name (optional)")).toHaveCount(0);
    await expect(record).toHaveAttribute("aria-current", "true");
    await expect(page.getByRole("heading", { name: "Felix Ferdinand", exact: true })).toBeFocused();
    await expect(page.getByRole("textbox", { name: "Name", exact: true })).toHaveValue("Felix Ferdinand");
  });

  test("rejects incorrect credentials, then supports editing and logout", async ({ page }) => {
    await mockCMS(page);
    await page.goto("/dashboard/");
    await page.getByLabel("Password", { exact: true }).fill("incorrect-fixture-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.locator('main [role="alert"]')).toContainText(/Sign-in failed|Invalid email or password/);
    await login(page);
    await expect(page.getByRole("textbox", { name: "Introduction", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Staff sign-in", exact: true })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Content sections" })).toHaveCount(0);
  });

  test("covers all six editors and preserves fields on revision failure", async ({ page }) => {
    const state = await mockCMS(page);
    await login(page);
    await page.getByRole("button", { name: "About", exact: true }).click();
    await expect(page.getByLabel("Research approach", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "People", exact: true }).click();
    await expect(page.getByLabel("Nationality", { exact: true })).toBeVisible();
    await page.getByLabel("Name", { exact: true }).fill("Edited draft name");
    state.failSave = true;
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(page.locator('main [role="alert"]')).toContainText("record changed");
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Edited draft name");
    state.failSave = false;
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Draft saved" })).toBeVisible();
    for (const [section, expected] of [["Research", "Description"], ["Projects", "Demo URL"], ["Publications", "Authors, in citation order"]]) {
      await page.getByRole("button", { name: section, exact: true }).click();
      await page.getByRole("button", { name: "Add record", exact: true }).click();
      await expect(page.getByLabel(expected, { exact: true })).toBeVisible();
    }
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });

  test("staff can clear example fields and publish the saved profile", async ({ page }) => {
    const state = await mockCMS(page);
    const person = state.entries.find(record => record.kind === "person")!;
    const examples = profileDraftExamples(person.id);
    Object.assign(person.draft, { ...examples, skills: [...examples.skills, "Staff-entered skill"] });
    await login(page);
    await page.getByRole("button", { name: "People", exact: true }).click();
    page.on("dialog", dialog => dialog.accept());
    const publish = page.getByRole("button", { name: "Publish saved draft" });
    const interests = page.getByRole("textbox", { name: "Research interests", exact: true });
    await expect(interests).toHaveValue("");
    await expect(interests).toHaveAttribute("placeholder", "List member-approved research interests");
    await expect(page.locator('textarea[name="skills"]')).toHaveValue("Staff-entered skill");
    await expect(page.getByLabel("Personal website URL")).toHaveValue("");
    await expect(page.getByRole("button", { name: "Remove resource 1" })).toHaveCount(0);
    await publish.click();
    await expect(page.getByRole("status").filter({ hasText: "Published for the next website build" })).toBeVisible();
    expect(person.published?.skills).toEqual(["Staff-entered skill"]);
  });

  test("publishes saved drafts and keeps record IDs permanent", async ({ page }) => {
    const state = await mockCMS(page);
    await login(page);
    await page.getByRole("button", { name: "People", exact: true }).click();
    await page.getByRole("button", { name: /Felix Ferdinand/ }).click();
    await expect(page.getByLabel("Record ID", { exact: true })).toHaveAttribute("readonly", "");
    await page.getByLabel("Research interests", { exact: true }).fill("Draft-only fixture text");
    const alternate = page.getByLabel("Alternate name (optional)");
    await alternate.fill("測試姓名");
    const skills = page.locator('textarea[name="skills"]');
    await skills.fill("Fixture skill\n");
    await skills.press("End");
    await skills.press("a");
    await expect(skills).toHaveValue("Fixture skill\na");
    await page.getByLabel("Personal website URL", { exact: true }).fill("https://profile.example.test");
    await page.getByRole("button", { name: "Add resource", exact: true }).click();
    const socials = page.getByRole("group", { name: "Social and professional links" });
    await socials.getByLabel("Link label", { exact: true }).fill("GitHub");
    await socials.getByLabel("URL", { exact: true }).fill("https://code.example.test/member");
    await expect(page.getByRole("button", { name: "Publish saved draft" })).toBeDisabled();
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Draft saved" })).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "People", exact: true }).click();
    await page.getByRole("button", { name: /Felix Ferdinand/ }).click();
    await expect(skills).toHaveValue("Fixture skill\na");
    page.once("dialog", dialog => dialog.accept());
    await expect(alternate).toHaveValue("測試姓名");
    await page.getByRole("button", { name: "Publish saved draft" }).click();
    await expect(page.getByRole("status").filter({ hasText: "current website has not changed" })).toBeVisible();
    expect(state.entries.find(entry => entry.id === "611521418")?.published?.interests).toBe("Draft-only fixture text");
    expect(state.entries.find(entry => entry.id === "611521418")?.published).toMatchObject({
      alternateName: "測試姓名",
      skills: ["Fixture skill", "a"], websiteUrl: "https://profile.example.test/",
      links: [{ label: "GitHub", href: "https://code.example.test/member" }],
    });
    await skills.fill("");
    await alternate.fill("");
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Draft saved" })).toBeVisible();
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: "Publish saved draft" }).click();
    await expect(page.getByRole("status").filter({ hasText: "current website has not changed" })).toBeVisible();
    expect(state.entries.find(entry => entry.id === "611521418")?.published?.skills).toBeUndefined();
    expect(state.entries.find(entry => entry.id === "611521418")?.published?.alternateName).toBeUndefined();
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: "Unpublish", exact: true }).click();
    await expect(page.getByRole("button", { name: "Delete member", exact: true })).toBeVisible();
  });

  test("announces session expiry without exposing editor content", async ({ page }) => {
    const state = await mockCMS(page);
    await login(page);
    await page.getByRole("textbox", { name: "Introduction", exact: true }).fill("Unsaved fixture copy");
    state.expired = true;
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(page.locator('main [role="alert"]')).toContainText("session expired");
    await expect(page.getByRole("heading", { name: "Staff sign-in", exact: true })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Introduction", exact: true })).toHaveCount(0);
    state.expired = false;
    await page.getByLabel("Password", { exact: true }).fill("fixture-only-password-not-live");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Introduction", exact: true })).toHaveValue("Unsaved fixture copy");
  });

  test("requests recovery and accepts a reset token", async ({ page }) => {
    const state = await mockCMS(page);
    await page.goto("/dashboard/");
    await page.getByRole("button", { name: "Send recovery email", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Recovery email requested");
    expect(state.recoveryRequested).toBe(true);
    await page.goto("/dashboard/?token=fixture-reset-token");
    await page.getByLabel("New password", { exact: true }).fill("replacement-fixture-password");
    await page.getByLabel("Confirm new password", { exact: true }).fill("replacement-fixture-password");
    await page.getByRole("button", { name: "Set password", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Password updated");
    expect(state.reset).toBe(true);
    expect(page.url()).not.toContain("token=");
  });
});



