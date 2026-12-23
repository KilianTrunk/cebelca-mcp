import { SafeError } from './errors.mjs';

// Never accept a URL, API method, resource or upstream parameters from a caller.
const resources = Object.freeze({
  invoices: 'invoice-sent',
  invoice_items: 'invoice-sent-b',
  services: 'invoice-sent-o',
  partners: 'partner',
});
export async function readRecords(kind, key, fetchImpl = fetch) {
  if (!Object.hasOwn(resources, kind))
    throw new SafeError('Operacija ni dovoljena.');
  return request(resources[kind], 'select-all', '', key, fetchImpl);
}

const operations = {
  create_draft: ['invoice-sent', 'insert-smart-2'],
  add_invoice_item: ['invoice-sent-b', 'insert-into'],
  assure_partner: ['partner', 'assure'],
  update_partner: ['partner', 'update-select'],
};

export async function writeRecord(action, fields, key, fetchImpl) {
  if (!Object.hasOwn(operations, action))
    throw new SafeError('Neznana operacija.');
  const [resource, method] = operations[action];
  try {
    const rows = await request(
      resource,
      method,
      new URLSearchParams(fields).toString(),
      key,
      fetchImpl,
    );
    const id = Number(rows[0]?.id);
    if (
      rows.length === 1 &&
      Number.isSafeInteger(id) &&
      id > 0 &&
      (action !== 'update_partner' || id === fields.id)
    )
      return { id };
  } catch (error) {
    if (error instanceof SafeError)
      throw new SafeError(
        error.message + ' Pred ponovitvijo preveri stanje v Čebelci.',
      );
  }
  throw new SafeError(
    'Zapis ni potrjen. Pred ponovitvijo preveri stanje v Čebelci.',
  );
}

async function request(resource, method, body, key, fetchImpl) {
  const url = new URL('https://www.cebelca.biz/API');
  url.search = new URLSearchParams({
    _r: resource,
    _m: method,
    _f: 'json',
  }).toString();
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(25000),
      headers: {
        Authorization: `Basic ${Buffer.from(`${key}:x`).toString('base64')}`,
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });
  } catch {
    throw new SafeError(
      'Povezava s Čebelco ni uspela (omrežje, preusmeritev ali časovna omejitev).',
    );
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new SafeError(
      `Čebelca HTTP ${response.status}; preveri ključ in API dostop.`,
    );
  }
  return parseRecords(await readBody(response));
}

async function readBody(response) {
  let text = '';
  let bytes = 0;
  try {
    const decoder = new TextDecoder();
    for await (const chunk of response.body) {
      bytes += chunk.byteLength;
      if (bytes > 20 * 1024 * 1024)
        throw new SafeError(
          'Odgovor presega 20 MB; rezultat ni popoln in ni vrnjen.',
        );
      text += decoder.decode(chunk, { stream: true });
    }
    text += decoder.decode();
  } catch (error) {
    if (error instanceof SafeError) throw error;
    throw new SafeError('Branje odgovora ni uspelo.');
  }
  return text;
}

function parseRecords(text) {
  // Do not echo raw error bodies, credentials, or HTML login pages.
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new SafeError('Čebelca ni vrnila JSON; preveri API dostop.');
  }
  if (Array.isArray(data) && data.length === 1 && Array.isArray(data[0]))
    data = data[0];
  if (
    !Array.isArray(data) ||
    !data.every(
      (row) =>
        row &&
        typeof row === 'object' &&
        !Array.isArray(row) &&
        !Object.hasOwn(row, 'error') &&
        !Object.hasOwn(row, 'err'),
    )
  ) {
    throw new SafeError(
      'Nepričakovana oblika odgovora API; potrebna je prilagoditev parserja.',
    );
  }
  return data;
}
