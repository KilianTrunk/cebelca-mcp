"""Locate installed runtimes without requiring interactive shell initialization."""
import os
from pathlib import Path
import re
import shutil
import subprocess


def executable(path):
    return path and Path(path).is_file() and os.access(path, os.X_OK)


def find_node():
    candidates = [shutil.which('node')]
    nvm = Path(os.environ.get('NVM_DIR', str(Path.home() / '.nvm')))
    def version(path):
        return tuple(int(n) for n in re.findall(r'\d+', path.parent.parent.name))
    candidates += sorted(nvm.glob('versions/node/*/bin/node'), key=version, reverse=True)
    candidates += [Path('/opt/homebrew/bin/node'), Path('/usr/local/bin/node')]
    for candidate in candidates:
        if not executable(candidate):
            continue
        try:
            result = subprocess.run([str(candidate), '--version'], capture_output=True, text=True, timeout=5)
            match = re.fullmatch(r'v(\d+)\.\d+\.\d+\s*', result.stdout)
            if result.returncode == 0 and match and int(match[1]) >= 22:
                return str(Path(candidate).absolute())
        except (OSError, subprocess.TimeoutExpired):
            continue
    return None


def find_codex():
    candidates = [shutil.which('codex')]
    for folder in [Path('/Applications'), Path.home() / 'Applications']:
        for app in ['ChatGPT.app', 'Codex.app']:
            resources = folder / app / 'Contents/Resources'
            candidates += [resources / 'codex-cli/CodexCLI.app/Contents/MacOS/codex', resources / 'codex']
    return next((str(Path(path).absolute()) for path in candidates if executable(path)), None)
