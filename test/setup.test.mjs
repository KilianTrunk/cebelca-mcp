import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setupKey } from '../src/credentials.mjs';
import { configuration, serverEntry } from '../src/clients.mjs';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'Čebelca MCP '));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'key');
  const env = { CEBELCA_API_KEY_FILE: file };
  return { dir, file, env };
}

test('setup verifies credentials before saving, reuses them and rotates only on request', async (t) => {
  const { file, dir, env } = fixture(t);
  const fetchImpl = async (url, options) => {
    assert.equal(url.searchParams.get('_r'), 'partner');
    assert.equal(url.searchParams.get('_m'), 'select-all');
    assert.equal(options.body, '');
    return Response.json([]);
  };
  const options = { env, fetchImpl, prompt: async () => 'first' };
  await setupKey(options);
  if (process.platform !== 'win32')
    assert.equal(statSync(file).mode & 0o777, 0o600);
  await setupKey({
    ...options,
    prompt: () => assert.fail('unexpected prompt'),
  });
  const rotate = { ...options, replace: true, prompt: async () => 'second' };
  await assert.rejects(
    setupKey({
      ...rotate,
      fetchImpl: async () => new Response('private', { status: 401 }),
    }),
    /401/,
  );
  assert.equal(readFileSync(file, 'utf8'), 'first\n');
  await setupKey(rotate);
  assert.equal(readFileSync(file, 'utf8'), 'second\n');
  assert.deepEqual(readdirSync(dir), ['key']);
});

test('config outputs only absolute paths, including spaces, without reading a secret', (t) => {
  const { env, file } = fixture(t);
  const entry = serverEntry(env);
  assert.equal(entry.env.CEBELCA_API_KEY_FILE, file);
  for (const client of [
    'json',
    'claude-desktop',
    'claude-code',
    'cursor',
    'gemini',
  ]) {
    assert.deepEqual(configuration(client, entry), {
      mcpServers: { cebelca: entry },
    });
  }
  assert.equal(configuration('vscode', entry).servers.cebelca.type, 'stdio');
  assert.deepEqual(configuration('opencode', entry).mcp.cebelca.command, [
    process.execPath,
    ...entry.args,
  ]);
  assert.match(configuration('codex', entry), /\[mcp_servers\.cebelca\.env\]/);
  assert.throws(() => configuration('invalid', entry));
  const result = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL('../src/setup.mjs', import.meta.url)),
      'config',
      'stdio',
    ],
    {
      env: { ...process.env, ...env, CEBELCA_API_KEY: 'never-print-this' },
      encoding: 'utf8',
    },
  );
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
  assert.deepEqual(JSON.parse(result.stdout), entry);
});

test('setup rejects secrets in the environment and paths in the checkout', async () => {
  const prompt = async () => 'fake';
  await assert.rejects(
    setupKey({ env: { CEBELCA_API_KEY: 'fake' }, prompt }),
    /CEBELCA_API_KEY/,
  );
  const env = {
    CEBELCA_API_KEY_FILE: fileURLToPath(new URL('../api-key', import.meta.url)),
  };
  await assert.rejects(
    setupKey({
      env,
      replace: true,
      prompt,
      fetchImpl: async () => Response.json([]),
    }),
    /zunaj projekta/,
  );
});
