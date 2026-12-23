import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, normalize } from 'node:path';
import { SafeError } from './errors.mjs';

export function keyFile(env = process.env) {
  const file =
    env.CEBELCA_API_KEY_FILE ??
    join(homedir(), '.config', 'cebelca-mcp', 'api-key');
  if (!isAbsolute(file))
    throw new SafeError('CEBELCA_API_KEY_FILE mora biti absolutna pot.');
  return normalize(file);
}

export function validateKey(value) {
  const key = value.trim();
  if (!key || /[\s:\x00-\x1f]/.test(key))
    throw new SafeError('Neveljaven API ključ.');
  return key;
}

export function loadKey(env = process.env) {
  if (env.CEBELCA_API_KEY !== undefined)
    return validateKey(env.CEBELCA_API_KEY);
  const file = keyFile(env);
  let value;
  try {
    value = readFileSync(file, 'utf8');
  } catch {
    throw new SafeError(
      'Ključa ni mogoče prebrati. Preveri CEBELCA_API_KEY_FILE ali zaženi npm run setup.',
    );
  }
  return validateKey(value);
}
