import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { auditSchedule, planSchedule } from '../src/audit.mjs';
import { parseInput } from '../src/input.mjs';

const lesson = { id: 'A', date: '2027-01-15', start: '09:00', end: '10:00', room: '101', teacher: 'T1', group: 'G1' };
const header = 'id,date,start,end,room,teacher,group';
const csv = header + '\nA,2027-01-15,09:00,10:00,101,T1,G1\nB,2027-01-15,09:45,10:45,101,T2,G2';

test('CSV: BOM, CRLF, кавычки, разделители и произвольный порядок полей', () => {
  const text = '\uFEFFgroup;id;date;start;end;room;teacher;course\r\nG1;A;2027-01-15;09:00;10:00;"Зал; ""Б""";T1;SQL\r\n';
  assert.deepEqual(parseInput(Buffer.from(text), 'input.csv'), [{ ...lesson, room: 'Зал; "Б"', course: 'SQL' }]);
  assert.deepEqual(parseInput(Buffer.from(csv))[0], lesson);
});

test('CSV: диагностика отсутствующего поля, дубликата, неполной строки и неверных кавычек', () => {
  for (const [value, pattern] of [
    ['id,date', /отсутствуют/], [header + ',id', /повторное/],
    [header + '\nA,B', /число столбцов/], [header + '\n"X', /незакрытая/],
    [header + '\n"X"bad', /неверные кавычки/],
  ]) assert.throws(() => parseInput(Buffer.from(value), 'x.csv'), pattern);
});

test('перенос учитывает другие занятия, сохраняет длительность и все остальные поля', () => {
  const input = [lesson, { ...lesson, id: 'B', start: '09:30', end: '10:30', teacher: 'T2', group: 'G2', course: 'SQL' },
    { ...lesson, id: 'C', room: '202', teacher: 'T2', group: 'G3', start: '10:00', end: '10:35' }];
  const original = structuredClone(input);
  const plan = planSchedule(input);
  assert.deepEqual(input, original);
  assert.deepEqual(plan.schedule[1], { ...input[1], start: '10:35', end: '11:35' });
  assert.equal(plan.moves.length, 1);
  assert.deepEqual(auditSchedule(plan.schedule).conflicts, []);
  assert.deepEqual(planSchedule(plan.schedule).moves, []);
});

test('если весь день занят, отчёт сохраняет нерешённую пару', () => {
  const allDay = { ...lesson, start: '00:00', end: '24:00' };
  const plan = planSchedule([allDay, { ...lesson, id: 'B' }]);
  assert.deepEqual(plan.moves, []);
  assert.deepEqual(plan.remaining, plan.audit.conflicts);
  assert.equal(plan.remaining.length, 1);
});

test('CLI разбирает новый CSV и выдаёт расписание для повторной строгой проверки', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-csv-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'input.csv');
  writeFileSync(file, csv);
  function check(input, output) {
    return spawnSync(process.execPath, ['src/cli.mjs', '--input', input, '--output', output, '--fail-on-conflicts'],
      { encoding: 'utf8', timeout: 5000 });
  }
  const first = check(file, dir);
  assert.equal(first.status, 2, first.stderr);
  const result = JSON.parse(readFileSync(join(dir, 'audit.json'), 'utf8'));
  assert.equal(result.conflicts.length, 1);
  assert.equal(result.remaining.length, 0);
  const next = check(join(dir, 'proposed.json'), join(dir, 'next'));
  assert.equal(next.status, 0, next.stderr);
  const sameDir = check(join(dir, 'proposed.json'), dir);
  assert.equal(sameDir.status, 1);
  assert.match(sameDir.stderr, /другой каталог вывода/);
  assert.equal(JSON.parse(readFileSync(join(dir, 'audit.json'), 'utf8')).conflicts.length, 1);
});
