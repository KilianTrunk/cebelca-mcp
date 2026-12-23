#!/usr/bin/env python3
"""Hidden credential input, private external file, then register local MCP."""
import getpass
import os
from pathlib import Path
from runtime import find_node, find_codex
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parent
node = find_node()
codex = find_codex()
if not node:
    sys.exit('Node.js >=22 ni najden. Namesti ga ali aktiviraj ustrezno verzijo NVM.')
if not codex:
    sys.exit('Codex CLI ni najden v PATH ali aplikacijah ChatGPT/Codex.')
print(f'Node.js: {node}')
print(f'Codex CLI: {codex}')
if not (root / 'node_modules/@modelcontextprotocol/sdk').is_dir():
    sys.exit('Najprej zaženi npm ci v mapi cebelca-mcp.')
if not sys.stdin.isatty():
    sys.exit('Zaženi v interaktivnem terminalu; ključ se vnese skrito.')
key = getpass.getpass('Čebelca API ključ (vnos je skrit): ').strip()
if not key or any(c.isspace() for c in key) or ':' in key:
    sys.exit('Neveljaven ključ; nič ni bilo shranjeno.')
if 'CEBELCA_API_KEY' in os.environ:
    sys.exit('Pred namestitvijo odstrani CEBELCA_API_KEY iz okolja.')
target = Path(os.environ.get('CEBELCA_API_KEY_FILE', Path.home() / '.config/cebelca-mcp/api-key'))
if not target.is_absolute() or root in target.resolve().parents:
    sys.exit('Izberi absolutno pot do ključa zunaj projekta.')
folder = target.parent
folder.mkdir(parents=True, exist_ok=True, mode=0o700)

fd, temporary = tempfile.mkstemp(dir=folder)
try:
    with os.fdopen(fd, 'w') as stream:
        stream.write(key + '\n')
    check_env = dict(os.environ, CEBELCA_API_KEY_FILE=temporary)
    result = subprocess.run([node, str(root / 'src/check.mjs')], env=check_env)
    if result.returncode:
        sys.exit('Preverjanje ni uspelo. Obstoječi ključ je ohranjen.')
    os.replace(temporary, target)
finally:
    if os.path.exists(temporary):
        os.unlink(temporary)
del key
print('Ključ shranjen izven projekta z dovoljenji 600.')
subprocess.run([
    codex, 'mcp', 'add', 'cebelca-readonly',
    '--env', f'CEBELCA_API_KEY_FILE={target}',
    '--', node, str(root / 'src/server.mjs')
], check=True)
print('MCP dodan. Odpri nov klepet v Codexu.')
