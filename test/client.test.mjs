import test from 'node:test';
import assert from 'node:assert/strict';
import { querySchema, selectRecords } from '../src/query.mjs';
import { readRecords } from '../src/client.mjs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';

test('every read operation has fixed origin, select-all, empty payload and no redirects', async () => {
  for (const [kind, resource] of Object.entries({
    invoices: 'invoice-sent',
    invoice_items: 'invoice-sent-b',
    services: 'invoice-sent-o',
    partners: 'partner',
  })) {
    const rows = await readRecords(kind, 'test-only', async (url, options) => {
      assert.equal(url.origin, 'https://www.cebelca.biz');
      assert.equal(url.pathname, '/API');
      assert.deepEqual(Object.fromEntries(url.searchParams), {
        _r: resource,
        _m: 'select-all',
        _f: 'json',
      });
      assert.equal(options.method, 'POST');
      assert.equal(options.body, '');
      assert.equal(options.redirect, 'error');
      assert.equal(
        options.headers.Authorization,
        `Basic ${Buffer.from('test-only:x').toString('base64')}`,
      );
      return new Response(JSON.stringify([[{ id: 1 }]]));
    });
    assert.deepEqual(rows, [{ id: 1 }]);
  }
});
test('read tools reject write methods and arbitrary resources', async () => {
  for (const kind of [
    'delete',
    'insert-into',
    'assure',
    'update',
    '__proto__',
    'https://evil.test',
    'invoices&_m=delete',
  ]) {
    await assert.rejects(
      readRecords(kind, 'fake', () => {
        assert.fail('Network called');
      }),
    );
  }
  for (const field of ['_m', '_r', 'url', 'method', 'body']) {
    assert.equal(querySchema.safeParse({ [field]: 'delete' }).success, false);
  }
});
test('filters stay local; pagination exposes next offset and fetched count', () => {
  const rows = [
    { id: 1, name: 'Žiga' },
    { id: 2, name: 'ŽIGA' },
    { id: 3, name: 'Ana' },
  ];
  const first = selectRecords(rows, { query: 'žiga', limit: 1 });
  assert.equal(first.matched_count, 2);
  assert.equal(first.fetched_count, 3);
  assert.equal(first.next_offset, 1);
  assert.equal(
    selectRecords(rows, { query: 'žiga', offset: 1 }).next_offset,
    null,
  );
  assert.deepEqual(selectRecords(rows, { equals: { id: '2' } }).records, [
    rows[1],
  ]);
  assert.deepEqual(
    selectRecords(rows, { equals: { missing: 'x' } }).records,
    [],
  );
});
test('upstream errors are never reflected into tool output', async () => {
  for (const response of [
    new Response('secret-value', { status: 401 }),
    new Response('<html>secret-value</html>'),
    new Response('{"error":"secret-value"}'),
    new Response('[{"error":"secret-value"}]'),
  ]) {
    await assert.rejects(
      readRecords('invoices', 'fake', async () => response),
      (error) => !error.message.includes('secret-value'),
    );
  }
  await assert.rejects(
    readRecords('invoices', 'fake', async () => {
      throw Error('secret-value');
    }),
    (error) => !error.message.includes('secret-value'),
  );
});
test('real stdio MCP handshake exposes four reads and four writes with distinct annotations', async () => {
  const client = new Client({ name: 'test', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../src/server.mjs', import.meta.url))],
    stderr: 'pipe',
  });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    const reads = tools.filter((tool) => tool.annotations.readOnlyHint);
    const writes = tools.filter((tool) => !tool.annotations.readOnlyHint);
    assert.deepEqual(writes.map((tool) => tool.name).sort(), [
      'cebelca_add_invoice_item',
      'cebelca_assure_partner',
      'cebelca_create_draft',
      'cebelca_update_partner',
    ]);
    for (const tool of writes) {
      assert.equal(tool.annotations.idempotentHint, false);
      assert.equal(tool.inputSchema.additionalProperties, false);
    }
    assert.deepEqual(reads.map((tool) => tool.name).sort(), [
      'cebelca_invoice_items',
      'cebelca_invoices',
      'cebelca_partners',
      'cebelca_services',
    ]);
    for (const tool of reads) {
      assert.equal(tool.annotations.readOnlyHint, true);
      assert.equal(tool.annotations.destructiveHint, false);
      assert.equal(tool.inputSchema.additionalProperties, false);
    }
    const invalid = await client.callTool({
      name: 'cebelca_invoices',
      arguments: { _m: 'delete' },
    });
    assert.equal(invalid.isError, true);
    const unknown = await client.callTool({
      name: 'cebelca_delete',
      arguments: {},
    });
    assert.equal(unknown.isError, true);
  } finally {
    await client.close();
  }
});
