import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { ScheduleError } from './audit.mjs';
import { createReports } from './output.mjs';

const usage = 'node src/cli.mjs --input файл.csv|файл.json --output каталог [--fail-on-conflicts]';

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
  const inputSha256 = createHash('sha256').update(bytes).digest('hex');
  const { audit, files } = createReports(bytes, values.input, inputSha256);

  if (Object.keys(files).some((name) => relative(values.input, join(values.output, name)) === '')) {
    throw new ScheduleError('Выберите другой каталог вывода, чтобы сохранить исходное расписание');
  }
  await mkdir(values.output, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    await writeFile(join(values.output, name), content);
  }
  console.log(`Занятий: ${audit.lessons}. Конфликтующих пар: ${audit.conflicts.length}. Отчёты: ${values.output}`);
  return values['fail-on-conflicts'] && audit.conflicts.length > 0 ? 2 : 0;
}

try {
  process.exitCode = await run();
} catch (error) {
  console.error(`Аудит остановлен: ${error.message}`);
  process.exitCode = 1;
}
