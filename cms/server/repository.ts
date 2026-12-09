import type { Pool, PoolClient, QueryResultRow } from "pg";
import { cleanMemberDraft, kinds, toPublishedSnapshot, validateDraft, validateId, validateMemberRole, validatePublish, type CmsAsset, type CmsEntry, type CmsFields } from "../model";
import { professorId } from "../../src/data/member-roles";
import { requiredFieldErrors } from "../required-fields";
import { CmsError, type CmsRepository, type EntryInput } from "./api";

const entryColumns = `id, kind, draft, published, sort_order AS "order", published_order AS "publishedOrder", revision, source_note AS "sourceNote", updated_at AS "updatedAt"`;
const assetColumns = `id, object_key AS key, mime, width, height, size, sha256`;
type Queryable = Pick<PoolClient, "query">;

function entry(row: QueryResultRow): CmsEntry {
  return { ...row, updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : row.updatedAt } as CmsEntry;
}
function editable(record: CmsEntry) {
  return record.kind === "person" ? { ...record, draft: cleanMemberDraft(record.id, record.draft) } : record;
}
async function list(db: Queryable) {
  const records = await db.query(`SELECT ${entryColumns} FROM cms.entries ORDER BY sort_order, id`);
  const images = await db.query(`SELECT ${assetColumns} FROM cms.assets ORDER BY created_at, id`);
  return { entries: records.rows.map(entry), assets: images.rows as CmsAsset[] };
}
function invalid<T>(operation: () => T): T {
  try { return operation(); }
  catch (error) { throw new CmsError(422, error instanceof Error ? error.message : "Invalid content."); }
}
function normalize(input: EntryInput): EntryInput {
  return invalid(() => {
    const id = validateId(input.id);
    if (!kinds.includes(input.kind)) throw new Error("Invalid content type.");
    if ((input.kind === "home" && id !== "home") || (input.kind === "about" && id !== "about") || (!['home', 'about'].includes(input.kind) && ['home', 'about'].includes(id))) throw new Error("Home and About use their reserved IDs.");
    if (typeof input.order !== "number") throw new Error("Display order is required.");
    if (input.sourceNote !== undefined && (typeof input.sourceNote !== "string" || input.sourceNote.length > 20000)) throw new Error("Invalid source note.");
    let draft = validateDraft(input.kind, input.draft);
    if (input.kind === "person") {
      draft.role = validateMemberRole(id, draft);
      draft = cleanMemberDraft(id, draft);
    }
    const [error] = Object.values(requiredFieldErrors(input.kind, draft, input.order));
    if (error) throw new Error(error);
    return { ...input, id, draft, sourceNote: input.sourceNote?.trim() };
  });
}

function checkImageApproval(draft: CmsFields, previous?: CmsFields) {
  if (draft.photoId && draft.photoId !== previous?.photoId && draft.photoApprovedId !== draft.photoId) {
    throw new CmsError(422, "Confirm permission to publish the selected image.");
  }
}
function current(entries: CmsEntry[], id: string, revision: number) {
  const found = entries.find(record => record.id === id);
  if (!found) throw new CmsError(404, "Record not found.");
  if (!Number.isSafeInteger(revision) || revision < 1) throw new CmsError(400, "A valid record revision is required.");
  if (found.revision !== revision) throw new CmsError(409, "This record changed in another window. Reload it before saving; your unsaved text is still here.");
  return found;
}

function checkDraftReferences(entries: CmsEntry[], fields: CmsFields) {
  if (fields.relatedIds?.some(id => !entries.some(record => record.id === id))) {
    throw new CmsError(422, "A related record no longer exists. Reload before saving.");
  }
}

function withoutRelatedId(fields: CmsFields, id: string) {
  if (!fields.relatedIds?.includes(id)) return fields;
  return { ...fields, relatedIds: fields.relatedIds.filter(relatedId => relatedId !== id) };
}

export function createRepository(pool: Pool): CmsRepository {
  async function transaction<T>(work: (db: PoolClient) => Promise<T>): Promise<T> {
    const db = await pool.connect();
    try {
      await db.query("BEGIN");
      // Serialize small CMS mutations so publication and reference checks stay atomic.
      await db.query("SELECT pg_advisory_xact_lock(71388246)");
      const value = await work(db);
      await db.query("COMMIT");
      return value;
    } catch (error) {
      await db.query("ROLLBACK").catch(() => undefined);
      if ((error as { code?: string }).code === "23505") throw new CmsError(409, "A record with this ID already exists.");
      throw error;
    } finally { db.release(); }
  }
  return {
    list: async () => {
      const { entries, assets } = await list(pool);
      return { assets, entries: entries.map(editable) };
    },
    create: async (raw) => {
      const input = normalize(raw);
      return transaction(async db => {
        if (input.id === professorId) throw new CmsError(422, "The professor’s profile is reserved.");
        checkImageApproval(input.draft);
        if (input.draft.relatedIds?.length) checkDraftReferences((await list(db)).entries, input.draft);
        const result = await db.query(`INSERT INTO cms.entries(id, kind, draft, sort_order, source_note) VALUES ($1,$2,$3,$4,$5) RETURNING ${entryColumns}`, [input.id, input.kind, input.draft, input.order, input.sourceNote ?? ""]);
        return entry(result.rows[0]);
      });
    },
    update: async (id, raw) => {
      const input = normalize(raw);
      if (input.id !== id) throw new CmsError(422, "Record IDs cannot change.");
      return transaction(async db => {
        const records = await list(db);
        const found = current(records.entries, id, input.revision!);
        if (found.kind !== input.kind) throw new CmsError(422, "Content types cannot change.");
        checkImageApproval(input.draft, found.draft);
        checkDraftReferences(records.entries, input.draft);
        const result = await db.query(`UPDATE cms.entries SET draft=$1, sort_order=$2, revision=revision+1, updated_at=now() WHERE id=$3 RETURNING ${entryColumns}`, [input.draft, input.order, id]);
        return entry(result.rows[0]);
      });
    },
    publish: (id, revision) => transaction(async db => {
      const records = await list(db);
      const found = current(records.entries, id, revision);
      const draft = found.kind === "person" ? cleanMemberDraft(id, found.draft) : found.draft;
      invalid(() => validatePublish({ ...found, draft }));
      const candidate = records.entries.map(record => record.id === id ? { ...record, published: draft, publishedOrder: record.order } : record);
      invalid(() => toPublishedSnapshot(candidate, records.assets));
      const result = await db.query(`UPDATE cms.entries SET draft=$2, published=$2, published_order=sort_order, revision=revision+1, updated_at=now() WHERE id=$1 RETURNING ${entryColumns}`, [id, draft]);
      return entry(result.rows[0]);
    }),
    unpublish: (id, revision) => transaction(async db => {
      const records = await list(db);
      const found = current(records.entries, id, revision);
      if (found.kind === "home" || found.kind === "about") throw new CmsError(422, "Home and About must stay published.");
      if (found.id === professorId) throw new CmsError(422, "The professor’s profile must stay published.");
      invalid(() => toPublishedSnapshot(records.entries.map(record => record.id === id ? { ...record, published: null, publishedOrder: null } : record), records.assets));
      const result = await db.query(`UPDATE cms.entries SET published=NULL, published_order=NULL, revision=revision+1, updated_at=now() WHERE id=$1 RETURNING ${entryColumns}`, [id]);
      return editable(entry(result.rows[0]));
    }),
    remove: (id, revision, unlink = false) => transaction(async db => {
      const records = await list(db);
      const found = current(records.entries, id, revision);
      if (found.id === professorId) throw new CmsError(422, "The professor’s profile cannot be deleted.");
      if (found.kind === "home" || found.kind === "about") throw new CmsError(422, "Home and About cannot be deleted.");
      const remaining = records.entries.filter(record => record.id !== id);
      if (unlink || found.kind === "person") {
        const updated = remaining.map(record => {
          const draft = withoutRelatedId(record.draft, id);
          const published = record.published ? withoutRelatedId(record.published, id) : null;
          return draft === record.draft && published === record.published ? record : { ...record, draft, published };
        });
        invalid(() => toPublishedSnapshot(updated, records.assets));
        for (const [index, record] of updated.entries()) {
          if (record === remaining[index]) continue;
          await db.query("UPDATE cms.entries SET draft=$1, published=$2, revision=revision+1, updated_at=now() WHERE id=$3",
            [record.draft, record.published, record.id]);
        }
      } else {
        if (found.published !== null) throw new CmsError(422, "Unpublish this record before deleting it.");
        if (remaining.some(record => record.draft.relatedIds?.includes(id) || record.published?.relatedIds?.includes(id))) throw new CmsError(422, "Remove references to this record before deleting it.");
      }
      await db.query("DELETE FROM cms.entries WHERE id=$1", [id]);
    }),
    getAsset: async id => {
      const result = await pool.query(`SELECT ${assetColumns} FROM cms.assets WHERE id=$1`, [id]);
      if (!result.rows[0]) throw new CmsError(404, "Image not found.");
      return result.rows[0] as CmsAsset;
    },
    addAsset: asset => transaction(async db => {
      await db.query("INSERT INTO cms.assets(id,object_key,mime,width,height,size,sha256) VALUES ($1,$2,$3,$4,$5,$6,$7)", [asset.id, asset.key, asset.mime, asset.width, asset.height, asset.size, asset.sha256]);
    }),
  };
}
