import { execFileSync } from 'node:child_process';
import {
  lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync
} from 'node:fs';
import { join, resolve } from 'node:path';

const project = resolve(import.meta.dirname, '..');
export const files = Object.freeze([
  'index.html', 'README.md', '.gitignore', 'package.json', 'package-lock.json',
  'src/arena.js', 'src/controls.js', 'src/effects.js', 'src/events.js', 'src/match.js',
  'src/game.css', 'art/human.svg', 'art/ai.svg', 'tools/release.mjs',
  'tests/arena.test.js', 'tests/controls.test.js', 'tests/effects.test.js',
  'tests/events.test.js', 'tests/match.test.js', 'tests/release.test.js', 'tests/browser.js'
]);

// Only allowlisted text files enter the ZIP. Do not follow links in any component.
function checkSource(root, name) {
  let path = root;
  for (const part of name.split('/')) {
    path = join(path, part);
    if (lstatSync(path).isSymbolicLink()) throw new Error('Refusing symbolic link: ' + name);
  }
  if (!lstatSync(path).isFile()) throw new Error('Expected a file: ' + name);
}

// Explicit timestamps and permissions avoid exporting local file metadata.
const writer = String.raw`
import pathlib, re, sys, zipfile
with zipfile.ZipFile(sys.stdout.buffer, 'w') as archive:
    for name in sys.argv[1:]:
        data = pathlib.Path(name).read_bytes()
        if name == 'README.md':
            data = re.sub(rb'(?:\r?\n)+<!-- [^\r\n]* - [0-9a-f-]{36} -->\s*$', b'\n', data, flags=re.I)
        entry = zipfile.ZipInfo('AIkills/' + name, (1980, 1, 1, 0, 0, 0))
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, data, zipfile.ZIP_DEFLATED)
`;

export function archive(root = project) {
  for (const name of files) checkSource(root, name);
  return execFileSync('python3', ['-I', '-c', writer, ...files], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'], timeout: 15000, maxBuffer: 8 * 1024 * 1024
  });
}

function release() {
  const zip = archive();
  const build = join(project, 'build');
  mkdirSync(build, { recursive: true });
  if (!lstatSync(build).isDirectory()) throw new Error('Expected a build directory');
  const temp = mkdtempSync(join(build, '.pack-'));
  try {
    const staged = join(temp, 'AIkills.zip');
    writeFileSync(staged, zip);
    renameSync(staged, join(build, 'AIkills.zip'));
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  console.log('build/AIkills.zip:', files.length, 'source files,', zip.length, 'bytes');
}

if (import.meta.main) release();
