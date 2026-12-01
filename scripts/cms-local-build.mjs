import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { approved } from '../src/data/approved-content.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const assetDirectory = resolve(root, 'public/cms-assets');
const reportFailure = () => { console.error('Local static build failed.'); process.exitCode = 1; };

try {
  if (assetDirectory !== resolve(root, 'public/cms-assets')) throw new Error('Unsafe generated asset path');
  await rm(assetDirectory, { recursive: true, force: true });
  const photos = [approved.about.environmentPhoto, ...approved.people.map(member => member.photo)].filter(Boolean);
  if (photos.length) await mkdir(assetDirectory, { recursive: true });
  for (const src of new Set(photos.map(photo => photo.src))) {
    const match = /^\/cms-assets\/([a-f0-9]{64})\.webp$/.exec(src);
    if (!match) throw new Error('Invalid offline image path');
    const name = match[1] + '.webp';
    const bytes = await readFile(resolve(root, 'src/data/approved-assets', name));
    if (createHash('sha256').update(bytes).digest('hex') !== match[1]) throw new Error('Invalid offline image checksum');
    await writeFile(resolve(assetDirectory, name), bytes);
  }
  if (process.argv.includes('--assets-only')) process.exit(0);
  const child = spawn(process.execPath, [resolve(root, 'node_modules/next/dist/bin/next'), 'build'], {
    cwd: root, stdio: 'inherit', env: { ...process.env, CMS_CONTENT_SOURCE: 'local' },
  });
  process.exitCode = await new Promise((resolveExit, reject) => {
    child.once('error', reject);
    child.once('exit', code => resolveExit(code ?? 1));
  });
} catch (error) { reportFailure(error); }
