import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { SafeError } from './errors.mjs';

export function loadKey(env = process.env) {
  let key = env.CEBELCA_API_KEY;
  if (key === undefined) {
    const file =
      env.CEBELCA_API_KEY_FILE ??
      join(homedir(), '.config', 'cebelca-mcp', 'api-key');
    if (!isAbsolute(file))
      throw new SafeError('CEBELCA_API_KEY_FILE mora biti absolutna pot.');
    try {
      key = readFileSync(file, 'utf8');
    } catch {
      throw new SafeError(
        'Ključa ni mogoče prebrati. Preveri CEBELCA_API_KEY_FILE ali zaženi setup.py.',
      );
    }
  }
  key = key.trim();
  if (!key || /[\s:]/.test(key)) throw new SafeError('Neveljaven API ključ.');
  return key;
}
