import { randomUUID } from 'node:crypto';
import {
  existsSync,
  linkSync,
  mkdirSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRecords } from './client.mjs';
import { keyFile, loadKey, validateKey } from './config.mjs';
import { SafeError } from './errors.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

function ensureOutsideProject(folder) {
  const path = relative(root, folder);
  if (!isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep))
    throw new SafeError('Izberi pot do ključa zunaj projekta.');
}

function saveKey(file, key, replace) {
  const folder = dirname(file);
  ensureOutsideProject(folder);
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  ensureOutsideProject(realpathSync(folder));
  const temp = join(folder, '.cebelca-' + randomUUID());
  try {
    writeFileSync(temp, key + '\n', { flag: 'wx', mode: 0o600 });
    // A hard link publishes a complete file and fails if another setup got there first.
    if (replace) renameSync(temp, file);
    else linkSync(temp, file);
  } finally {
    if (existsSync(temp)) unlinkSync(temp);
  }
}

export async function setupKey({
  env = process.env,
  replace = false,
  prompt,
  fetchImpl = fetch,
}) {
  if (env.CEBELCA_API_KEY !== undefined)
    throw new SafeError(
      'CEBELCA_API_KEY je že nastavljen. Za neposredno uporabo preveri dostop z npm run check. Za shranjevanje ključa odstrani spremenljivko iz okolja.',
    );
  const file = keyFile(env);
  const reuse = existsSync(file) && !replace;
  const key = reuse ? loadKey(env) : validateKey(await prompt());
  await readRecords('partners', key, fetchImpl);
  if (!reuse) saveKey(file, key, replace);
  return file;
}
