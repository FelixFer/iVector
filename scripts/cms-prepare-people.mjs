import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { database, required, reportFailure } from './cms-common.mjs';
import { profileDraftExamples, seedEntries, validateDraft } from '../cms/model.ts';

try {
  const path = process.argv[2];
  if (!path) throw new Error('Supply the original private backup content.json for this rollout.');
  const backup = JSON.parse(await readFile(path, 'utf8'));
  const target = new URL(required('CMS_DATABASE_URL'));
  if (backup.version !== 1 || backup.source.databaseHost !== target.hostname || backup.source.databaseName !== target.pathname) {
    throw new Error('The backup must come from the target database.');
  }
  const originals = seedEntries.filter(record => record.kind === 'person').map(({ id }) => {
    const row = backup.entries.find(record => record.kind === 'person' && record.id === id);
    if (!row?.published || !Number.isSafeInteger(row.revision)) throw new Error('Original member missing in the backup.');
    return row;
  });
  const pool = database('CMS_DATABASE_URL');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(71388246)');
    let updated = 0;
    for (const original of originals) {
      const { rows: [current] } = await client.query("SELECT * FROM cms.entries WHERE kind='person' AND id=$1 FOR UPDATE", [original.id]);
      if (!current || current.revision !== original.revision) continue;
      assert.deepEqual(current.draft, original.draft, 'Draft differs from its backup');
      const next = { ...current.draft };
      for (const [field, example] of Object.entries(profileDraftExamples(current.id))) {
        if (!next[field]?.length) next[field] = example;
      }
      validateDraft('person', next);
      const { rows } = await client.query(`UPDATE cms.entries SET draft=$1, revision=revision+1, updated_at=now()
        WHERE id=$2 AND revision=$3 AND draft IS DISTINCT FROM $1::jsonb RETURNING published,published_order`, [next, current.id, current.revision]);
      if (rows.length) {
        assert.deepEqual(rows[0].published, original.published, 'Published fields changed');
        assert.equal(rows[0].published_order, original.published_order, 'Published order changed');
        updated++;
      }
    }
    await client.query('COMMIT');
    console.log(`Updated ${updated} of ${originals.length} member drafts. Previously changed revisions were preserved.`);
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); await pool.end(); }
} catch (error) { reportFailure(error); }
