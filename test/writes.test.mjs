import test from 'node:test';
import assert from 'node:assert/strict';
import { executeWrite } from '../src/writes.mjs';

const draft = {
  id_partner: 7,
  date_sent: '2026-02-01',
  date_served: '2026-01-31',
  date_to_pay: '2026-02-16',
  id_document_ext: 'example-42',
  currency: 'GBP',
};
const item = {
  id_invoice_sent: 42,
  title: 'A & B\nŽ',
  qty: 2.5,
  price: 60,
  vat: 22,
};

function simulate(...responses) {
  const calls = [];
  const send = async (url, options) => {
    calls.push({
      resource: url.searchParams.get('_r'),
      method: url.searchParams.get('_m'),
      fields: Object.fromEntries(new URLSearchParams(options.body)),
      redirect: options.redirect,
    });
    return Response.json(responses.shift());
  };
  return { calls, send };
}

test('creates an unnumbered draft and appends an encoded item after checking its status', async () => {
  const { calls, send } = simulate(
    [[{ id: '42' }]],
    [{ id: 42, title: '', disabled: 0, fiscalized: null }],
    [{ id: 99 }],
  );
  assert.deepEqual(await executeWrite('create_draft', draft, 'fake', send), {
    id: 42,
  });
  assert.deepEqual(await executeWrite('add_invoice_item', item, 'fake', send), {
    id: 99,
  });
  assert.deepEqual(
    calls.map((c) => [c.resource, c.method]),
    [
      ['invoice-sent', 'insert-smart-2'],
      ['invoice-sent', 'select-all'],
      ['invoice-sent-b', 'insert-into'],
    ],
  );
  assert.equal(calls[0].fields.date_sent, '01.02.2026');
  assert.equal(calls[0].fields.title, '');
  assert.equal(calls[0].fields.prevent_duplicates, '1');
  assert.equal(calls[0].fields.currency, 'GBP');
  assert.equal(calls[2].fields.title, item.title);
  assert.ok(calls.every((c) => c.redirect === 'error'));
});

test('rejects issued, missing, fiscalized or disabled invoices before appending', async () => {
  for (const extra of [
    { title: '2026-42' },
    { id: 43 },
    { fiscalized: 1 },
    { disabled: 1 },
  ]) {
    const { calls, send } = simulate([
      { id: 42, title: '', disabled: 0, fiscalized: 0, ...extra },
    ]);
    await assert.rejects(executeWrite('add_invoice_item', item, 'fake', send));
    assert.deepEqual(
      calls.map((c) => c.method),
      ['select-all'],
    );
  }
});

test('unknown fields, invalid dates and empty changes never reach the API', async () => {
  const { calls, send } = simulate();
  for (const fields of [
    { title: 'issued' },
    { _m: 'delete' },
    { date_sent: '2026-02-30' },
    { date_served0: '2026-03-01' },
  ]) {
    await assert.rejects(
      executeWrite('create_draft', { ...draft, ...fields }, 'fake', send),
    );
  }
  await assert.rejects(executeWrite('update_partner', { id: 7 }, 'fake', send));
  assert.equal(calls.length, 0);
});

test('assure and partial update preserve unrelated fields and return only the ID', async () => {
  const existing = {
    id: 7,
    name: 'Primer',
    street: 'Ulica',
    postal: '001',
    city: 'Kraj',
    vatid: '',
    phone: '',
    website: '',
    email: '',
    notes: '',
    vatbound: 0,
    custaddr: '',
    payment_period: 15,
    street2: '',
    country: 'SI',
    parent: 0,
    bankacc: '',
    bic_bei: '',
    internal_id: '',
    reg_num: '',
    flags: 0,
    pdfpwd: 'hidden',
    disct: 0,
    lang: 'sl',
    disabled: 0,
    id_pricelist: 0,
  };
  const { calls, send } = simulate([{ id: 7 }], [existing], [[existing]]);
  assert.deepEqual(
    await executeWrite('assure_partner', { name: 'Primer' }, 'fake', send),
    { id: 7 },
  );
  assert.deepEqual(
    await executeWrite(
      'update_partner',
      { id: 7, city: 'Novo mesto' },
      'fake',
      send,
    ),
    { id: 7 },
  );
  assert.deepEqual(
    calls.map((c) => c.method),
    ['assure', 'select-all', 'update-select'],
  );
  assert.equal(calls[2].fields.postal, '001');
  assert.equal(calls[2].fields.city, 'Novo mesto');
  assert.equal(calls[2].fields.pdfpwd, 'hidden');
});

test('ambiguous and rejected writes are never retried or reflected', async () => {
  for (const response of [
    [],
    [[{ id: 7, err: 'secret' }]],
    ['validation', 'secret'],
    [{}],
  ]) {
    const { calls, send } = simulate(response);
    await assert.rejects(
      executeWrite('create_draft', draft, 'fake', send),
      (error) =>
        !error.message.includes('secret') &&
        error.message.includes('preveri stanje'),
    );
    assert.equal(calls.length, 1);
  }
});
