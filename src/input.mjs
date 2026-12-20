import { ScheduleError } from './audit.mjs';

const fields = ['id', 'date', 'start', 'end', 'room', 'teacher', 'group'];

function csvRows(text) {
  const delimiter = text.split(/\r?\n/, 1)[0].includes(';') ? ';' : ',';
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let closed = false;
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === undefined) throw new ScheduleError('CSV: незакрытая кавычка');
      if (ch !== '"') field += ch;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === delimiter || ch === '\n' || ch === '\r' || ch === undefined) {
      row.push(field);
      field = '';
      closed = false;
      if (ch !== delimiter) {
        if (row.length > 1 || row[0].trim()) rows.push(row);
        row = [];
        if (ch === '\r' && text[i + 1] === '\n') i++;
      }
    } else if (ch === '"' && !field && !closed) {
      quoted = true;
    } else {
      if (ch === '"' || closed) throw new ScheduleError('CSV: неверные кавычки в записи ' + (rows.length + 1));
      field += ch;
    }
  }
  return rows;
}

function readCsv(text) {
  const [header, ...rows] = csvRows(text);
  const names = header?.map((field) => field.trim().toLowerCase()) ?? [];
  if (new Set(names).size !== names.length || names.includes('')) {
    throw new ScheduleError('CSV: пустое или повторное имя столбца');
  }
  const missing = fields.filter((field) => !names.includes(field));
  if (missing.length) throw new ScheduleError('CSV: отсутствуют столбцы ' + missing.join(', '));
  return rows.map((row, i) => {
    if (row.length !== names.length) {
      throw new ScheduleError('CSV: неверное число столбцов в записи ' + (i + 2));
    }
    return Object.fromEntries(names.map((name, index) => [name, row[index]]));
  });
}

export function parseInput(bytes, filename = '') {
  const csv = /\.csv$/i.test(filename);
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).trim();
    if (csv || (!filename && text && !/^[\[{]/.test(text))) return readCsv(text);
    return JSON.parse(text);
  } catch (error) {
    if (error instanceof ScheduleError) throw error;
    const format = csv ? 'CSV' : 'JSON';
    throw new ScheduleError('Ошибка чтения ' + format + ': ' + error.message, { cause: error });
  }
}
