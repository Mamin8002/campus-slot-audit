import { createHash } from 'node:crypto';
import { appendFile, cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { auditSchedule } from '../src/audit.mjs';
import { createReports } from '../src/output.mjs';

const root = 'dist/site';
const repo = process.env.GITHUB_REPOSITORY;
const run = process.env.GITHUB_RUN_ID;
const commit = process.env.GITHUB_SHA;
const runUrl = run && 'https://github.com/' + repo + '/actions/runs/' + run;
const selected = process.env.SCHEDULE_FILE?.trim();
const inline = process.env.SCHEDULE_TEXT;

async function sources() {
  if (inline?.trim()) {
    if (selected) throw new Error('Укажите либо имя файла, либо текст расписания');
    const name = inline.trimStart().startsWith('[') ? 'input.json' : 'input.csv';
    return [{ name, bytes: Buffer.from(inline) }];
  }
  const names = (await readdir('data', { withFileTypes: true }))
    .filter((entry) => entry.isFile() && /^[a-zA-Z0-9_-]+\.(csv|json)$/i.test(entry.name))
    .map((entry) => entry.name).sort();
  if (selected && !names.includes(selected)) throw new Error('Выберите файл из data/: ' + names.join(', '));
  if (!names.length) throw new Error('В data/ нет файлов расписания');
  return Promise.all((selected ? [selected] : names).map(async (name) =>
    ({ name, bytes: await readFile(join('data', name)) })));
}

const inputs = await sources();
const manifest = { commit, runUrl, reports: [] };
const summary = ['# Результат аудита', '', '| Файл | Занятий | Пар до | Переносов | Пар после |',
  '| --- | ---: | ---: | ---: | ---: |'];
for (const { name, bytes } of inputs) {
  const digest = createHash('sha256').update(bytes).digest('hex');
  const { audit, files } = createReports(bytes, name, digest);
  const dir = join(root, 'reports', name);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'source.' + name.split('.').at(-1).toLowerCase()), bytes);
  for (const [file, content] of Object.entries(files)) await writeFile(join(dir, file), content);

  const saved = JSON.parse(await readFile(join(dir, 'proposed.json'), 'utf8'));
  const check = auditSchedule(saved);
  if (check.lessons !== audit.lessons || JSON.stringify(check.conflicts) !== JSON.stringify(audit.remaining)) {
    throw new Error('Повторная проверка не совпала с отчётом для ' + name);
  }
  manifest.reports.push({ name, digest, before: audit.conflicts.length, after: check.conflicts.length });
  summary.push(`| ${name} | ${audit.lessons} | ${audit.conflicts.length} | ${audit.moves.length} | ${check.conflicts.length} |`);
  console.log(`${name}: ${audit.lessons} занятий, пар до/после: ${audit.conflicts.length}/${check.conflicts.length}, SHA-256 ${digest}`);
}
await cp('web', root, { recursive: true });
for (const name of ['audit', 'input', 'output', 'report']) {
  await cp('src/' + name + '.mjs', join(root, name + '.mjs'));
}
await writeFile(join(root, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
summary.push('', 'В архиве для каждого расписания есть исходный файл, отчёты audit.md и audit.json и предложенное расписание proposed.json.', '');
if (runUrl) summary.push('[Журнал запуска](' + runUrl + ') · [Версия программы](https://github.com/' + repo + '/commit/' + commit + ')', '');
await writeFile('dist/summary.md', summary.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) {
  await appendFile(process.env.GITHUB_STEP_SUMMARY, summary.join('\n'));
  for (const { name } of inputs) {
    const report = await readFile(join(root, 'reports', name, 'audit.md'), 'utf8');
    await appendFile(process.env.GITHUB_STEP_SUMMARY, '\n## ' + name + '\n\n' + report.slice(0, 12000) + '\n');
  }
}
