import { loadKey } from './config.mjs';
import { SafeError } from './errors.mjs';
import { readRecords } from './client.mjs';
try {
  await readRecords('partners', loadKey());
  console.log('OK: bralni API dostop deluje. Podatki strank niso izpisani.');
} catch (error) {
  console.error(
    error instanceof SafeError ? error.message : 'Preverjanje ni uspelo.',
  );
  process.exitCode = 1;
}
