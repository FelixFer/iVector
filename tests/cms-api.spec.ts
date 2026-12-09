import { expect, test } from "@playwright/test";
import { generateKeyPair, SignJWT } from "jose";
import sharp from "sharp";
import type { Pool, PoolClient } from "pg";
import { seedEntries, toPublishedSnapshot, type CmsAsset, type CmsEntry, type CmsFields } from "../cms/model";
import { CmsError, createCmsHandler, type CmsRepository, type CmsStorage } from "../cms/server/api";
import { createTokenVerifier } from "../cms/server/auth";
import { createRepository } from "../cms/server/repository";
import { prepareImage } from "../cms/server/storage";

const origin = "https://cms.example.test";
const issuer = "https://auth.example.test";
const owner = "approved-owner-id";
const asset: CmsAsset = { id: "image", key: "images/image.webp", mime: "image/webp", width: 2, height: 2, size: 12, sha256: "a".repeat(64) };

async function fixture() {
  const { publicKey, privateKey } = await generateKeyPair("EdDSA");
  let calls = 0;
  const repository: CmsRepository = {
    list: async () => { calls++; return { entries: [], assets: [] }; },
    create: async input => ({ ...input, sourceNote: input.sourceNote ?? "", revision: 1, published: null, publishedOrder: null, updatedAt: new Date(0).toISOString() }),
    update: async () => { throw new CmsError(409, "This record changed in another window."); },
    publish: async () => { throw new CmsError(422, "Title is required."); },
    unpublish: async () => { throw new CmsError(422, "Home and About must stay published."); },
    remove: async () => undefined,
    getAsset: async () => asset,
    addAsset: async () => { calls++; },
  };
  const storage: CmsStorage = {
    upload: async () => asset,
    preview: async () => "https://storage.example.test/short-lived",
    remove: async () => undefined,
  };
  const handler = createCmsHandler({ repository, storage, ownerId: owner, allowedOrigins: [origin], verifyToken: createTokenVerifier(async () => publicKey, issuer) });
  const token = (sub = owner, tokenIssuer = issuer, expired = false) => new SignJWT({}).setProtectedHeader({ alg: "EdDSA" }).setSubject(sub).setIssuer(tokenIssuer).setIssuedAt().setExpirationTime(expired ? Math.floor(Date.now() / 1000) - 1 : "5m").sign(privateKey);
  return { handler, repository, storage, token, calls: () => calls };
}

test("CMS verifies signed, unexpired owner tokens before any data access", async () => {
  const f = await fixture();
  for (const [token, status] of [[undefined, 401], ["forged", 401], [await f.token(owner, issuer, true), 401], [await f.token(owner, "https://other-auth.example.test"), 401], [await f.token("unapproved-user"), 403]] as const) {
    const response = await f.handler(new Request(`${origin}/entries`, { headers: token ? { Authorization: `Bearer ${token}`, Origin: origin } : { Origin: origin } }));
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("no-store");
  }
  expect(f.calls()).toBe(0);
  const response = await f.handler(new Request(`${origin}/entries`, { headers: { Authorization: `Bearer ${await f.token()}`, Origin: origin } }));
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ supportsAlternateName: true });
  expect(f.calls()).toBe(1);
});

test("CMS CORS is an exact origin allowlist and preflight never reads content", async () => {
  const f = await fixture();
  const denied = await f.handler(new Request(`${origin}/entries`, { headers: { Authorization: `Bearer ${await f.token()}`, Origin: "https://cms.example.test.attacker.test" } }));
  expect(denied.status).toBe(403);
  expect(denied.headers.get("access-control-allow-origin")).toBeNull();
  const preflight = await f.handler(new Request(`${origin}/entries`, { method: "OPTIONS", headers: { Origin: origin } }));
  expect(preflight.status).toBe(204);
  expect(preflight.headers.get("access-control-allow-origin")).toBe(origin);
  expect(preflight.headers.get("access-control-allow-methods")).toContain("PUT");
  expect(f.calls()).toBe(0);
});

test("CMS handles malformed requests, edit conflicts, and safe backend errors", async () => {
  const f = await fixture();
  const headers = { Authorization: `Bearer ${await f.token()}`, "Content-Type": "application/json", Origin: origin };
  const malformed = await f.handler(new Request(`${origin}/entries`, { method: "POST", headers, body: "{" }));
  expect(malformed.status).toBe(400);
  const oversized = await f.handler(new Request(`${origin}/entries`, { method: "POST", headers, body: "x".repeat(262145) }));
  expect(oversized.status).toBe(413);
  const conflict = await f.handler(new Request(`${origin}/entries/home`, { method: "PUT", headers, body: "{}" }));
  expect(conflict.status).toBe(409);
  const validation = await f.handler(new Request(`${origin}/entries/home/publish`, { method: "POST", headers, body: JSON.stringify({ revision: 1 }) }));
  expect(validation.status).toBe(422);
  f.repository.list = async () => { throw new Error("postgres://private-password@private-host"); };
  const unavailable = await f.handler(new Request(`${origin}/entries`, { headers }));
  expect(unavailable.status).toBe(503);
  expect(await unavailable.text()).not.toMatch(/private-password|postgres:|private-host/);
});

test("CMS forwards relationship cleanup only on explicit delete opt-in", async () => {
  const f = await fixture();
  const calls: [string, number, boolean | undefined][] = [];
  f.repository.remove = async (id, revision, unlink) => { calls.push([id, revision, unlink]); };
  const headers = { Authorization: `Bearer ${await f.token()}`, "Content-Type": "application/json", Origin: origin };
  for (const unlink of [undefined, "true", true]) {
    const response = await f.handler(new Request(`${origin}/entries/project`, {
      method: "DELETE", headers, body: JSON.stringify({ revision: 2, unlink }),
    }));
    expect(await response.json()).toEqual({ ok: true });
  }
  expect(calls).toEqual([["project", 2, false], ["project", 2, false], ["project", 2, true]]);
});

test("CMS image uploads clean up storage when metadata cannot be saved", async () => {
  const f = await fixture();
  let removed = false;
  f.storage.remove = async value => { expect(value.id).toBe(asset.id); removed = true; };
  f.repository.addAsset = async () => { throw new Error("Database offline"); };
  const data = new FormData();
  data.set("file", new File([new Uint8Array([1, 2])], "ignored-name.png", { type: "image/png" }));
  const response = await f.handler(new Request(`${origin}/assets`, { method: "POST", headers: { Authorization: `Bearer ${await f.token()}`, Origin: origin }, body: data }));
  expect(response.status).toBe(503);
  expect(removed).toBe(true);
  const preview = await f.handler(new Request(`${origin}/assets/image/url`, { headers: { Authorization: `Bearer ${await f.token()}` } }));
  expect(await preview.json()).toEqual({ url: "https://storage.example.test/short-lived" });
});

test("CMS converts validated raster bytes to WebP and rejects scripts or oversized images", async () => {
  const png = await sharp({ create: { width: 2, height: 3, channels: 3, background: "#ddd" } }).png().toBuffer();
  const image = await prepareImage(png);
  expect(image.width).toBe(2); expect(image.height).toBe(3);
  expect(image.sha256).toMatch(/^[a-f0-9]{64}$/);
  expect((await sharp(image.bytes).metadata()).format).toBe("webp");
  await expect(prepareImage(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>'))).rejects.toThrow("valid, still PNG");
  await expect(prepareImage(new Uint8Array(5242881))).rejects.toThrow("5 MB");
  const huge = await sharp({ create: { width: 4097, height: 1, channels: 3, background: "#ddd" } }).png().toBuffer();
  await expect(prepareImage(huge)).rejects.toThrow("4096");
});

function fakePool(entries: CmsEntry[], failDelete = false) {
  const statements: string[] = [];
  const writes: { sql: string; params: unknown[] }[] = [];
  const query = async (sql: string, params: unknown[] = []) => {
    statements.push(sql);
    if (/^(UPDATE|DELETE|INSERT)/.test(sql)) writes.push({ sql, params });
    if (failDelete && sql.startsWith("DELETE")) throw new Error("Delete failed");
    if (sql.includes("FROM cms.entries")) return { rows: structuredClone(entries) };
    if (sql.includes("FROM cms.assets")) return { rows: [] };
    return { rows: [] };
  };
  const client = { query, release: () => undefined } as unknown as PoolClient;
  return { pool: { query, connect: async () => client } as unknown as Pool, statements, writes };
}
const publishedSeeds = (): CmsEntry[] => seedEntries.map(value => ({ ...structuredClone(value), published: value.draft, publishedOrder: value.order }));

test("repository protects singleton and professor records even with unlink enabled", async () => {
  const entries = publishedSeeds();
  const f = fakePool(entries);
  const repository = createRepository(f.pool);
  await expect(repository.update("home", { ...entries[0], revision: 99 })).rejects.toMatchObject({ status: 409 });
  for (const id of ["home", "about", "yu-chieh-ho"]) {
    await expect(repository.remove(id, 1, true)).rejects.toThrow("cannot be deleted");
  }
  expect(f.statements.some(sql => /^(UPDATE|DELETE|INSERT)/.test(sql))).toBe(false);
  expect(f.statements.filter(sql => sql === "ROLLBACK")).toHaveLength(4);
});

for (const published of [false, true]) {
  test(`deleting a linked ${published ? "published project" : "research draft"} clears only structured references`, async () => {
    const entries = publishedSeeds();
    const targetFields = { title: "Fixture target", description: "Fixture description" };
    const target: CmsEntry = {
      ...entries[3], id: "target", kind: published ? "project" : "researchArea", draft: targetFields,
      published: published ? targetFields : null, publishedOrder: published ? 1 : null,
    };
    const unrelatedId = entries[4].id;
    const paper: CmsEntry = {
      ...entries[4], id: "paper", kind: "publication",
      draft: { title: "Draft about Fixture target", authors: ["Fixture target"], venue: "Venue", year: 2026, relatedIds: [target.id, unrelatedId] },
      published: { title: "Paper about Fixture target", authors: ["Fixture target"], venue: "Venue", year: 2025, relatedIds: published ? [target.id, unrelatedId] : [unrelatedId] },
    };
    entries.push(target, paper);
    const f = fakePool(entries), repository = createRepository(f.pool);
    await expect(repository.remove(target.id, target.revision)).rejects.toThrow(published ? "Unpublish" : "Remove references");
    await expect(repository.remove(target.id, target.revision + 1, true)).rejects.toMatchObject({ status: 409 });
    expect(f.writes).toEqual([]);

    const failure = fakePool(entries, true);
    await expect(createRepository(failure.pool).remove(target.id, target.revision, true)).rejects.toThrow("Delete failed");
    expect(failure.writes.map(write => write.sql.split(" ")[0])).toEqual(["UPDATE", "DELETE"]);
    expect(failure.statements.at(-1)).toBe("ROLLBACK");
    expect(failure.statements).not.toContain("COMMIT");

    await repository.remove(target.id, target.revision, true);
    expect(f.writes).toEqual([
      { sql: expect.stringContaining("revision=revision+1"), params: [{ ...paper.draft, relatedIds: [unrelatedId] }, { ...paper.published, relatedIds: [unrelatedId] }, paper.id] },
      { sql: "DELETE FROM cms.entries WHERE id=$1", params: [target.id] },
    ]);
    expect(f.statements.at(-1)).toBe("COMMIT");
    const stale = structuredClone(paper);
    const [draft, publicFields] = f.writes[0].params as [CmsFields, CmsFields];
    Object.assign(paper, { draft, published: publicFields, revision: paper.revision + 1 });
    entries.splice(entries.indexOf(target), 1);
    await expect(repository.update(paper.id, stale)).rejects.toMatchObject({ status: 409 });
    const snapshot = toPublishedSnapshot(entries, []);
    expect(snapshot.researchAreas.concat(snapshot.projects)).not.toContainEqual(expect.objectContaining({ id: target.id }));
    expect(snapshot.publications).toEqual([expect.objectContaining({ ...publicFields, id: paper.id })]);
  });
}

test("saving requires marked fields and fresh permission for a replacement image", async () => {
  const entries = publishedSeeds();
  const { pool, writes } = fakePool(entries);
  const repository = createRepository(pool);
  const original = entries[1];
  original.draft = { ...original.draft, photoId: "existing", photoAlt: "Image", photoSource: "Old credit", photoPermission: "Old permission" };
  await expect(repository.create({ id: "new", kind: "project", order: 1, draft: { title: "New project" } })).rejects.toThrow("Description is required");
  await expect(repository.update(original.id, {
    ...original, draft: { ...original.draft, photoId: "replacement" },
  })).rejects.toThrow("selected image");
  expect(writes).toEqual([]);
});

test("only the existing professor may use the Professor role", async () => {
  const entries = publishedSeeds();
  const f = fakePool(entries), repository = createRepository(f.pool);
  const professor = entries[2];
  const student = entries[3];
  await expect(repository.create({ ...student, draft: { role: "Assistant Professor" } })).rejects.toThrow("reserved");
  await expect(repository.update(professor.id, { ...professor, draft: { role: "PhD Student" } })).rejects.toThrow("role is locked");
  await expect(repository.unpublish(professor.id, 1)).rejects.toThrow("must stay published");
  expect(f.writes).toEqual([]);
});

test("deleting a published student removes draft and published references before commit", async () => {
  const entries = publishedSeeds();
  const student = entries[3], reference = entries[4];
  entries.push({
    ...reference, id: "paper", kind: "publication",
    draft: { title: "Draft paper", authors: [student.draft.name!], year: 2026, venue: "Venue", relatedIds: [student.id, reference.id] },
    published: { title: "Paper", authors: [student.draft.name!], year: 2025, venue: "Venue", relatedIds: [student.id] },
  });
  const paper = entries.at(-1)!;
  const f = fakePool(entries), repository = createRepository(f.pool);
  await repository.remove(student.id, student.revision);
  expect(f.writes).toEqual([
    { sql: expect.stringContaining("revision=revision+1"), params: [{ ...paper.draft, relatedIds: [reference.id] }, { ...paper.published, relatedIds: [] }, paper.id] },
    { sql: "DELETE FROM cms.entries WHERE id=$1", params: [student.id] },
  ]);
  expect(f.statements.at(-1)).toBe("COMMIT");
  entries.splice(3, 1);
  await expect(repository.update(paper.id, paper)).rejects.toThrow("related record no longer exists");
});

test("repository blocks publications with broken references and prevents dependent unpublishing", async () => {
  const entries = publishedSeeds();
  entries[3].draft.relatedIds = ["missing"];
  const f = fakePool(entries), repository = createRepository(f.pool);
  await expect(repository.publish(entries[3].id, 1)).rejects.toThrow("Unknown related ID");
  entries[3].draft.relatedIds = [];
  entries[4].published = { ...entries[4].published, relatedIds: [entries[3].id] };
  await expect(repository.unpublish(entries[3].id, 1)).rejects.toThrow("Unknown related ID");
  expect(f.statements.some(sql => /^UPDATE/.test(sql))).toBe(false);
  await expect(repository.create({ id: "home", kind: "person", order: 0, draft: {}, sourceNote: "" })).rejects.toThrow("reserved IDs");
});
