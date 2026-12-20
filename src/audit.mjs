const resources = ['room', 'teacher', 'group'];
const idPattern = /^[a-z0-9_-]{1,40}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export class ScheduleError extends Error {}

function requiredText(value, field, location) {
  if (typeof value !== 'string' || !value.trim() || /[\p{Cc}\p{Cf}\u2028\u2029]/u.test(value)) {
    throw new ScheduleError(`${location}: поле «${field}» должно быть непустой строкой без управляющих символов`);
  }
  return value.normalize('NFC').trim();
}

function parseMinute(time, field, location) {
  if (time === '24:00' && field === 'end') return 1440;
  if (typeof time !== 'string' || !timePattern.test(time) || time.length !== 5) {
    throw new ScheduleError(`${location}: поле «${field}» должно содержать время ЧЧ:ММ`);
  }
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

function parseLesson(row, index, ids) {
  const location = `Занятие №${index + 1}`;
  if (row === null || typeof row !== 'object' || Array.isArray(row)) {
    throw new ScheduleError(`${location}: ожидался объект`);
  }
  const { id, date, start, end } = row;
  if (typeof id !== 'string' || !idPattern.test(id) || /\s/u.test(id)) {
    throw new ScheduleError(`${location}: нужен id из 1–40 латинских букв, цифр, дефисов или подчёркиваний`);
  }
  if (ids.has(id)) throw new ScheduleError(`${location}: повторный id «${id}»`);
  const dateValue = typeof date === 'string' && date.length === 10 && datePattern.test(date)
    ? new Date(`${date}T00:00:00Z`)
    : new Date(NaN);
  if (!Number.isFinite(dateValue.getTime()) || !dateValue.toISOString().startsWith(date)) {
    throw new ScheduleError(`${location}: некорректная дата «${String(date)}», ожидается ГГГГ-ММ-ДД`);
  }
  const startMinute = parseMinute(start, 'start', location);
  const endMinute = parseMinute(end, 'end', location);
  if (startMinute >= endMinute) {
    throw new ScheduleError(`${location}: конец должен быть позже начала в пределах суток`);
  }

  const normalizedResources = Object.fromEntries(
    resources.map((field) => [field, requiredText(row[field], field, location)]),
  );
  ids.add(id);
  return { id, date, start, end, startMinute, endMinute, ...normalizedResources };
}

function compareText(left, right) {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

function findConflicts(lessons) {
  const byResource = new Map();
  for (const lesson of lessons) {
    for (const kind of resources) {
      const key = JSON.stringify([lesson.date, kind, lesson[kind]]);
      if (!byResource.has(key)) byResource.set(key, { kind, lessons: [] });
      byResource.get(key).lessons.push(lesson);
    }
  }

  const byPair = new Map();
  for (const { kind, lessons: bucket } of byResource.values()) {
    bucket.sort((a, b) => a.startMinute - b.startMinute || compareText(a.id, b.id));
    let active = [];
    for (const current of bucket) {
      active = active.filter((previous) => previous.endMinute > current.startMinute);
      for (const previous of active) {
        const ids = [previous.id, current.id].sort(compareText);
        const key = JSON.stringify(ids);
        if (!byPair.has(key)) {
          byPair.set(key, {
            ids,
            date: current.date,
            start: current.start,
            end: previous.endMinute < current.endMinute ? previous.end : current.end,
            minutes: Math.min(previous.endMinute, current.endMinute) - current.startMinute,
            reasons: [],
          });
        }
        byPair.get(key).reasons.push({ kind, value: current[kind] });
      }
      active.push(current);
    }
  }

  const conflicts = [...byPair.values()].sort((a, b) =>
    compareText(a.date, b.date) || compareText(a.start, b.start)
    || compareText(a.ids[0], b.ids[0]) || compareText(a.ids[1], b.ids[1]));
  for (const { reasons } of conflicts) {
    reasons.sort((a, b) => resources.indexOf(a.kind) - resources.indexOf(b.kind));
  }
  return conflicts;
}

function parseSchedule(input) {
  if (!Array.isArray(input)) throw new ScheduleError('Ожидается JSON-массив занятий');
  const ids = new Set();
  return input.map((row, index) => parseLesson(row, index, ids));
}

export function auditSchedule(input) {
  const lessons = parseSchedule(input);
  const conflicts = findConflicts(lessons);
  const counts = { room: 0, teacher: 0, group: 0 };
  const involved = new Set();
  for (const conflict of conflicts) {
    for (const { kind } of conflict.reasons) counts[kind] += 1;
    for (const id of conflict.ids) involved.add(id);
  }
  return {
    lessons: lessons.length,
    days: new Set(lessons.map(({ date }) => date)).size,
    affectedLessons: involved.size,
    counts,
    conflicts,
  };
}

function clock(minute) {
  return [Math.floor(minute / 60), minute % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

function nearestSlot(lesson, busy) {
  const duration = lesson.endMinute - lesson.startMinute;
  let best;
  for (let start = 8 * 60; start + duration <= 20 * 60; start += 5) {
    if (busy.some((other) => start < other.endMinute && other.startMinute < start + duration)) continue;
    if (best === undefined || Math.abs(start - lesson.startMinute) < Math.abs(best - lesson.startMinute)) {
      best = start;
    }
  }
  return best;
}

export function planSchedule(input) {
  const audit = auditSchedule(input);
  const lessons = parseSchedule(input);
  const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
  const moves = [];
  for (const { ids } of audit.conflicts) {
    const pair = ids.map((id) => byId.get(id));
    if (pair[0].endMinute <= pair[1].startMinute || pair[1].endMinute <= pair[0].startMinute) continue;
    // Keep the earlier lesson when possible. A move must fit the entire current schedule.
    pair.sort((a, b) => b.startMinute - a.startMinute || compareText(b.id, a.id));
    for (const lesson of pair) {
      const busy = lessons.filter((other) => other !== lesson && other.date === lesson.date
        && resources.some((kind) => lesson[kind] === other[kind]));
      const start = nearestSlot(lesson, busy);
      if (start === undefined) continue;
      const end = start + lesson.endMinute - lesson.startMinute;
      moves.push({
        id: lesson.id, date: lesson.date, from: lesson.start, until: lesson.end,
        start: clock(start), end: clock(end),
      });
      Object.assign(lesson, { startMinute: start, endMinute: end, start: clock(start), end: clock(end) });
      break;
    }
  }
  const schedule = input.map((row, i) => ({ ...row, start: lessons[i].start, end: lessons[i].end }));
  const remaining = auditSchedule(schedule).conflicts;
  return { audit, moves, schedule, remaining };
}
