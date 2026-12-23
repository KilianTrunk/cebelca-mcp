import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadKey } from '../src/config.mjs';

test('key precedence, rotation and invalid overrides', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'cebelca-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'key');
  const env = { CEBELCA_API_KEY_FILE: file };
  assert.throws(() => loadKey(env));
  writeFileSync(file, 'first\n');
  assert.equal(loadKey(env), 'first');
  writeFileSync(file, 'second');
  assert.equal(loadKey(env), 'second');
  assert.equal(loadKey({ ...env, CEBELCA_API_KEY: 'override' }), 'override');
  for (const key of ['', 'secret:bad', 'secret space']) {
    assert.throws(
      () => loadKey({ ...env, CEBELCA_API_KEY: key }),
      (error) => !error.message.includes('secret'),
    );
  }
  assert.throws(() => loadKey({ CEBELCA_API_KEY_FILE: 'relative' }));
});
