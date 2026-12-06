import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TextDecoder, parseArgs } from 'node:util';
import { ScheduleError, auditSchedule } from './audit.mjs';
import { renderReport } from './report.mjs';

const usage = 'node src/cli.mjs --input расписание.json --output каталог [--fail-on-conflicts]';

async function run() {
  const { values } = parseArgs({
    options: {
      input: { type: 'string' },
      output: { type: 'string' },
      'fail-on-conflicts': { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(usage);
    return 0;
  }
  if (!values.input || !values.output) throw new ScheduleError(`Укажите вход и каталог вывода. ${usage}`);

  const bytes = await readFile(values.input);
  let input;
  try {
    input = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch (error) {
    throw new ScheduleError(`Ошибка чтения JSON в «${values.input}»: ${error.message}`, { cause: error });
  }
  const audit = auditSchedule(input);
  const inputSha256 = createHash('sha256').update(bytes).digest('hex');

  await mkdir(values.output, { recursive: true });
  await writeFile(join(values.output, 'audit.json'), JSON.stringify({ inputSha256, ...audit }, null, 2) + '\n');
  await writeFile(join(values.output, 'audit.md'), renderReport(audit, inputSha256));
  console.log(`Занятий: ${audit.lessons}. Конфликтующих пар: ${audit.conflicts.length}. Отчёты: ${values.output}`);
  return values['fail-on-conflicts'] && audit.conflicts.length > 0 ? 2 : 0;
}

try {
  process.exitCode = await run();
} catch (error) {
  console.error(`Аудит остановлен: ${error.message}`);
  process.exitCode = 1;
}
