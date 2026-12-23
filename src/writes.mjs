import { z } from 'zod';
import { readRecords, writeRecord } from './client.mjs';
import { SafeError } from './errors.mjs';

const id = z.int().positive();
const name = z.string().trim().min(1);
const date = z.iso.date();
const percentage = z.number().min(0).max(100);

const partner = z.strictObject({
  name,
  street: z.string().optional(),
  street2: z.string().optional(),
  postal: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  vatid: z.string().optional(),
  vatbound: z.union([z.literal(0), z.literal(1)]).optional(),
  email: z.string().optional(),
  website: z.string().optional(),
  phone: z.string().optional(),
  notes: z.string().optional(),
  payment_period: z.int().nonnegative().optional(),
});

// update-select resets omitted fields to defaults. Preserve fields outside the editable subset too.
const partnerFields = [
  ...Object.keys(partner.shape),
  'custaddr',
  'bankacc',
  'bic_bei',
  'internal_id',
  'reg_num',
  'flags',
  'parent',
  'pdfpwd',
  'disct',
  'lang',
  'disabled',
  'id_pricelist',
];

export const writes = {
  create_draft: {
    description:
      'Create one unnumbered invoice header. Supply ISO dates and a stable unique external ID. Add items separately using the returned id. Never automatically retry a write.',
    schema: z.strictObject({
      id_partner: id,
      date_sent: date,
      date_to_pay: date,
      date_served: date,
      date_served0: date.optional(),
      id_document_ext: name,
      pub_notes: z.string().optional(),
      pub_notes2: z.string().optional(),
      currency: z
        .string()
        .regex(/^[A-Z]{3}$/)
        .optional(),
      id_profile: id.optional(),
      tags: z.string().optional(),
      reverse_vat: z.union([z.literal(0), z.literal(1)]).optional(),
    }),
  },
  add_invoice_item: {
    description:
      'Append one line to an unnumbered draft. Use its internal id_invoice_sent. Price is per unit before VAT. Check existing lines before retrying.',
    schema: z.strictObject({
      id_invoice_sent: id,
      title: name,
      qty: z.number(),
      mu: z.string().optional(),
      price: z.number(),
      vat: percentage,
      discount: percentage.optional(),
      tax_type: z.string().optional(),
      sortorder: z.int().nonnegative().optional(),
    }),
  },
  assure_partner: {
    description:
      'Find or create a partner in Čebelca and return the partner ID.',
    schema: partner,
  },
  update_partner: {
    description:
      'Edit an existing partner by internal id. Provide only changed fields. Empty strings clear text fields.',
    schema: partner.partial().extend({ id }),
  },
};

function localDate(iso) {
  return iso.split('-').reverse().join('.');
}

async function currentRecord(kind, target, key, fetchImpl) {
  const rows = await readRecords(kind, key, fetchImpl);
  const row = rows.find((record) => String(record.id) === String(target));
  if (!row) throw new SafeError('Zapis s tem ID-jem ni bil najden.');
  return row;
}

export async function executeWrite(action, input, key, fetchImpl = fetch) {
  if (!Object.hasOwn(writes, action)) throw new SafeError('Neznana operacija.');
  const fields = writes[action].schema.parse(input);
  if (action === 'create_draft') {
    if (fields.date_served0 && fields.date_served0 > fields.date_served)
      throw new SafeError('Začetek obdobja je po koncu obdobja.');
    for (const field of [
      'date_sent',
      'date_served',
      'date_served0',
      'date_to_pay',
    ]) {
      if (fields[field]) fields[field] = localDate(fields[field]);
    }
    Object.assign(fields, { title: '', doctype: 0, prevent_duplicates: 1 });
  }
  if (action === 'add_invoice_item') {
    const invoice = await currentRecord(
      'invoices',
      fields.id_invoice_sent,
      key,
      fetchImpl,
    );
    if (
      !Object.hasOwn(invoice, 'title') ||
      (invoice.title !== '' && invoice.title !== null) ||
      Number(invoice.disabled) !== 0 ||
      Number(invoice.fiscalized) !== 0
    )
      throw new SafeError(
        'Postavko lahko dodaš samo aktivnemu osnutku brez številke.',
      );
  }
  if (action === 'update_partner') {
    if (Object.keys(fields).length === 1)
      throw new SafeError('Navedi spremembe partnerja.');
    const existing = await currentRecord('partners', fields.id, key, fetchImpl);
    for (const field of partnerFields) {
      if (!Object.hasOwn(existing, field))
        throw new SafeError(
          'Nepopolni podatki partnerja. Posodobitev ustavljena.',
        );
      fields[field] ??= existing[field] ?? '';
    }
  }
  return writeRecord(action, fields, key, fetchImpl);
}
