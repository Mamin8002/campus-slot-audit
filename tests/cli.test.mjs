import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const sample = fileURLToPath(new URL('./fixtures/overlaps.json', import.meta.url));

function temporaryDirectory(t) {
  const path = mkdtempSync(join(tmpdir(), 'slot-audit-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}

function invoke(input, output, ...flags) {
  const result = spawnSync(process.execPath, [cli, '--input', input, '--output', output, ...flags], {
    encoding: 'utf8',
    timeout: 5000,
  });
  assert.ifError(result.error);
  return result;
}

test('CLI создаёт оба детерминированных отчёта и возвращает 2 в строгом режиме', (t) => {
  const path = temporaryDirectory(t);
  const output = join(path, 'first');
  const second = join(path, 'second');
  const normal = invoke(sample, output);
  assert.equal(normal.status, 0, normal.stderr);
  const strict = invoke(sample, second, '--fail-on-conflicts');
  assert.equal(strict.status, 2, strict.stderr);
  assert.match(strict.stdout, /Конфликтующих пар: 5/);
  for (const name of ['audit.json', 'audit.md']) {
    assert.deepEqual(readFileSync(join(output, name)), readFileSync(join(second, name)));
  }
  const audit = JSON.parse(readFileSync(join(output, 'audit.json'), 'utf8'));
  const digest = createHash('sha256').update(readFileSync(sample)).digest('hex');
  assert.equal(audit.inputSha256, digest);
  assert.equal(audit.conflicts.length, 5);
  assert.ok(readFileSync(join(output, 'audit.md'), 'utf8').includes(digest));
});

test('CLI принимает пустое расписание в строгом режиме и отклоняет битый JSON и UTF-8', (t) => {
  const path = temporaryDirectory(t);
  const input = join(path, 'input.json');
  const output = join(path, 'result');
  for (const invalid of ['[', Buffer.from([0x5b, 0xff, 0x5d])]) {
    writeFileSync(input, invalid);
    const result = invoke(input, output);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Ошибка чтения JSON/);
    assert.equal(existsSync(output), false);
  }
  writeFileSync(input, '[]');
  const result = invoke(input, output, '--fail-on-conflicts');
  assert.equal(result.status, 0, result.stderr);
  assert.match(readFileSync(join(output, 'audit.md'), 'utf8'), /пересечений.*не найдено/i);
});
