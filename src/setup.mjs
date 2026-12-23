import { parseArgs } from 'node:util';
import password from '@inquirer/password';
import { configuration, register, serverEntry } from './clients.mjs';
import { setupKey } from './credentials.mjs';
import { SafeError } from './errors.mjs';

const help = `npm run setup -- [odjemalec] [--rotate]
npm run --silent config -- [odjemalec]

Samodejna registracija pri setup: codex, claude-code
Izpis nastavitev: claude-desktop, cursor, vscode, gemini, opencode, json, stdio
Brez odjemalca se izpiše json. --rotate zamenja ključ po preverjanju.`;

async function prompt() {
  if (!process.stdin.isTTY || !process.stdout.isTTY)
    throw new SafeError(
      'Za skrit vnos zaženi setup v interaktivnem terminalu.',
    );
  return password({ message: 'Čebelca API ključ', mask: false });
}

async function main() {
  const { values, positionals } = parseArgs({
    options: {
      help: { type: 'boolean', short: 'h' },
      rotate: { type: 'boolean' },
    },
    allowPositionals: true,
  });
  const [mode, client = 'json'] = positionals;
  if (values.help) return console.log(help);
  if (
    !['setup', 'config'].includes(mode) ||
    positionals.length > 2 ||
    (mode === 'config' && values.rotate)
  )
    throw new SafeError(help);
  const entry = serverEntry();
  const output = configuration(client, entry);
  if (mode === 'setup') {
    const file = await setupKey({ prompt, replace: values.rotate });
    console.error('Dostop preverjen. Datoteka s ključem: ' + file);
    if (client === 'codex' || client === 'claude-code')
      return register(client, entry);
  }
  console.log(
    typeof output === 'string' ? output : JSON.stringify(output, null, 2),
  );
}

main().catch((error) => {
  if (error instanceof SafeError) console.error(error.message);
  else if (error.name === 'ExitPromptError') console.error('Vnos preklican.');
  else if (error.code?.startsWith('ERR_PARSE_ARGS')) console.error(help);
  else
    console.error(
      'Namestitev ni uspela. Preveri pot in dovoljenja za zapis datoteke s ključem.',
    );
  process.exitCode = 1;
});
