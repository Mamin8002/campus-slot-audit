import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { auditSchedule, ScheduleError } from '../src/audit.mjs';
import { renderReport } from '../src/report.mjs';

const sample = JSON.parse(readFileSync(new URL('./fixtures/overlaps.json', import.meta.url), 'utf8'));

test('контрольное расписание: все пары, точные интервалы и причины', () => {
  const audit = auditSchedule(sample);
  assert.equal(audit.lessons, 8);
  assert.equal(audit.days, 2);
  assert.equal(audit.affectedLessons, 7);
  assert.deepEqual(audit.counts, { room: 2, teacher: 3, group: 2 });
  assert.deepEqual(
    audit.conflicts.map(({ ids, start, end, minutes, reasons }) =>
      [ids.join('/'), start, end, minutes, reasons.map(({ kind }) => kind).join('/')]),
    [
      ['lab-01/lab-02', '09:30', '10:00', 30, 'room/teacher'],
      ['lab-01/lab-03', '10:00', '10:30', 30, 'group'],
      ['lab-03/lab-05', '10:45', '11:00', 15, 'room/group'],
      ['lab-04/lab-05', '10:45', '11:15', 30, 'teacher'],
      ['lab-07/lab-08', '09:45', '10:00', 15, 'teacher'],
    ],
  );
});

test('валидатор диагностирует дубликаты, неверные даты, интервалы и ресурсы', () => {
  const row = sample[0];
  for (const [input, message] of [
    [{}, /массив/],
    [[null], /№1.*объект/],
    [[row, row], /№2.*повторный id/],
    [[{ ...row, id: 'bad\n' }], /№1.*id/],
    [[{ ...row, date: '2026-02-29' }], /№1.*дата/],
    [[{ ...row, start: '24:00' }], /№1.*start/],
    [[{ ...row, start: '10:30' }], /№1.*позже/],
    [[{ ...row, group: ' ' }], /№1.*group/],
  ]) {
    assert.throws(() => auditSchedule(input), (error) => {
      assert.ok(error instanceof ScheduleError);
      assert.match(error.message, message);
      return true;
    });
  }
});

test('пустое расписание и допустимый конец суток', () => {
  assert.deepEqual(auditSchedule([]), {
    lessons: 0, days: 0, affectedLessons: 0, counts: { room: 0, teacher: 0, group: 0 }, conflicts: [],
  });
  const row = { ...sample[0], date: '2028-02-29', start: '23:45', end: '24:00' };
  const audit = auditSchedule([row, { ...row, id: 'another', start: '23:59' }]);
  assert.equal(audit.conflicts[0].minutes, 1);
  assert.equal(audit.conflicts[0].end, '24:00');
});

test('нормализация ресурсов и безопасный текст в таблице Markdown', () => {
  const room = ' Ё | <b> ';
  const audit = auditSchedule([
    { ...sample[0], room },
    { ...sample[1], room: 'Е\u0308 | <b>' },
  ]);
  assert.equal(audit.counts.room, 1);
  const report = renderReport(audit, 'abc123');
  assert.match(report, /Ё &#124; &#60;b&#62;/);
  assert.doesNotMatch(report, /<b>/);
  assert.match(report, /abc123/);
});
