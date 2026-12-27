import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { archive, files } from '../tools/release.mjs';

const inspect = `
import json, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    assert z.testzip() is None
    assert len(z.namelist()) == len(set(z.namelist()))
    print(json.dumps({name: z.read(name).decode() for name in z.namelist()}))
`;

function scratch(t) {
  const base = resolve('.qa/release');
  mkdirSync(base, { recursive: true });
  const path = mkdtempSync(join(base, 'check-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}

test('source archive is reproducible and contains only editable project files', t => {
  const zip = archive();
  assert.deepEqual(archive(), zip);
  const path = join(scratch(t), 'test.zip');
  writeFileSync(path, zip);
  const entries = JSON.parse(execFileSync('python3', ['-I', '-c', inspect, path], {
    stdio: ['ignore', 'pipe', 'pipe'], timeout: 15000
  }));
  assert.equal(files.length, 21);
  assert.deepEqual(Object.keys(entries), files.map(name => 'AIkills/' + name));
  for (const name of files) {
    assert.match(name, /^(?:[\w-]+\/)?[\w.-]+$/);
    const text = entries['AIkills/' + name];
    const local = readFileSync(name, 'utf8');
    if (name === 'README.md') {
      assert.equal(text.trim(), local.split('<!--')[0].trim());
      assert.doesNotMatch(text, /<!--/);
    } else assert.equal(text, local);
  }
});

test('an incomplete source tree or linked input cannot be packed', t => {
  const root = scratch(t);
  assert.throws(() => archive(root), { code: 'ENOENT' });
  symlinkSync(resolve(root, '..'), join(root, 'index.html'), 'junction');
  assert.throws(() => archive(root), /symbolic link/);
});
