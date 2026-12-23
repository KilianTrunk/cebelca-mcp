import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { keyFile } from './config.mjs';
import { SafeError } from './errors.mjs';

export function serverEntry(env = process.env) {
  return {
    command: process.execPath,
    args: [fileURLToPath(new URL('./server.mjs', import.meta.url))],
    env: { CEBELCA_API_KEY_FILE: keyFile(env) },
  };
}

export function configuration(client, entry) {
  const { command, args, env } = entry;
  switch (client) {
    case 'codex':
      return [
        '[mcp_servers.cebelca]',
        'command = ' + JSON.stringify(command),
        'args = ' + JSON.stringify(args),
        '[mcp_servers.cebelca.env]',
        'CEBELCA_API_KEY_FILE = ' + JSON.stringify(env.CEBELCA_API_KEY_FILE),
      ].join('\n');
    case 'vscode':
      return { servers: { cebelca: { type: 'stdio', ...entry } } };
    case 'opencode':
      return {
        mcp: {
          cebelca: {
            type: 'local',
            command: [command, ...args],
            environment: env,
          },
        },
      };
    case 'claude-code':
    case 'cursor':
    case 'claude-desktop':
    case 'gemini':
    case 'json':
      return { mcpServers: { cebelca: entry } };
    case 'stdio':
      return entry;
    default:
      throw new SafeError(
        'Neznan odjemalec. Za možnosti zaženi npm run setup -- --help.',
      );
  }
}

function codexCommand() {
  if (
    process.platform !== 'darwin' ||
    !spawnSync('codex', ['--version'], { stdio: 'ignore' }).error
  )
    return 'codex';
  for (const dir of ['/Applications', join(homedir(), 'Applications')]) {
    for (const app of ['Codex.app', 'ChatGPT.app']) {
      const resources = join(dir, app, 'Contents/Resources');
      for (const path of [
        'codex',
        'codex-cli/CodexCLI.app/Contents/MacOS/codex',
      ]) {
        const candidate = join(resources, path);
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  return 'codex';
}

export function register(client, entry) {
  const { command, args, env } = entry;
  const [binary, ...params] =
    client === 'codex'
      ? [
          codexCommand(),
          'mcp',
          'add',
          'cebelca',
          '--env',
          'CEBELCA_API_KEY_FILE=' + env.CEBELCA_API_KEY_FILE,
          '--',
          command,
          ...args,
        ]
      : [
          'claude',
          'mcp',
          'add-json',
          'cebelca',
          JSON.stringify({ type: 'stdio', ...entry }),
          '--scope',
          'user',
        ];
  const result = spawnSync(binary, params, { stdio: 'inherit' });
  if (result.status !== 0)
    throw new SafeError(
      'Registracija ni uspela. Preveri CLI in obstoječi vnos. Ročna konfiguracija: npm run --silent config -- ' +
        client,
    );
}
