import assert from 'node:assert/strict';
import test from 'node:test';
import { auditSchedule } from '../src/audit.mjs';

const kinds = ['room', 'teacher', 'group'];

function clock(minute) {
  return `09:${String(minute).padStart(2, '0')}`;
}

function reference(lessons) {
  const occupied = new Map();
  const pairs = new Map();
  for (const lesson of lessons) {
    for (const kind of kinds) {
      for (let minute = lesson.from; minute < lesson.to; minute += 1) {
        const slot = JSON.stringify([lesson.date, kind, lesson[kind], minute]);
        const earlierIds = occupied.get(slot) ?? [];
        for (const priorId of earlierIds) {
          const key = [priorId, lesson.id].sort().join('/');
          if (!pairs.has(key)) pairs.set(key, { minutes: new Set(), kinds: new Set() });
          pairs.get(key).minutes.add(minute);
          pairs.get(key).kinds.add(kind);
        }
        earlierIds.push(lesson.id);
        occupied.set(slot, earlierIds);
      }
    }
  }
  return Object.fromEntries([...pairs].map(([key, { minutes, kinds: matches }]) => {
    const values = [...minutes];
    return [key, [clock(Math.min(...values)), clock(Math.max(...values) + 1), values.length, [...matches].sort()]];
  }));
}

function scenario(seed) {
  let state = seed;
  function next(maximum) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state >>> 8) % maximum;
  }
  return Array.from({ length: 6 + next(18) }, (_, index) => {
    const from = next(40);
    const to = from + 1 + next(17);
    return {
      id: `L${index}`, date: `2026-12-0${1 + next(3)}`, from, to,
      start: clock(from), end: clock(to),
      room: `R${next(4)}`, teacher: `T${next(5)}`, group: `G${next(6)}`,
    };
  });
}

test('250 расписаний совпадают с независимой поминутной моделью и не зависят от порядка строк', () => {
  for (let seed = 1; seed <= 250; seed += 1) {
    const lessons = scenario(seed);
    const audit = auditSchedule(lessons);
    const actual = Object.fromEntries(audit.conflicts.map(({ ids, start, end, minutes, reasons }) =>
      [ids.join('/'), [start, end, minutes, reasons.map(({ kind }) => kind).sort()]]));
    assert.equal(Object.keys(actual).length, audit.conflicts.length, `Повтор пары, seed=${seed}`);
    assert.deepEqual(actual, reference(lessons), `Расхождение с поминутной моделью, seed=${seed}`);
    assert.deepEqual(auditSchedule(lessons.toReversed()), audit, `Нестабильный порядок, seed=${seed}`);
  }
});
