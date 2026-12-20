import { createReports } from './output.mjs';

const element = (id) => document.getElementById(id);
const labels = { room: 'Аудитория', group: 'Группа', teacher: 'Преподаватель' };
let manifest;
let revision = 0;
const blobs = [];

function table(target, headings, rows, empty) {
  const box = element(target);
  box.replaceChildren();
  if (!rows.length) {
    box.textContent = empty;
    return;
  }
  const table = document.createElement('table');
  for (const [index, values] of [headings, ...rows].entries()) {
    const row = table.insertRow();
    for (const value of values) {
      const cell = document.createElement(index ? 'td' : 'th');
      cell.textContent = value;
      row.append(cell);
    }
  }
  box.append(table);
}

function show(name, audit, urls, published) {
  element('source').textContent = published ? name + ' · Project CI' : name + ' · Локальный расчёт';
  element('origin').hidden = !published || !manifest.runUrl;
  if (published && manifest.runUrl) {
    element('origin').href = manifest.runUrl;
    element('origin').textContent = 'Журнал CI · ' + manifest.commit.slice(0, 7) + ' ↗';
  }
  element('lessons').textContent = audit.lessons;
  element('before').textContent = audit.conflicts.length;
  element('moved').textContent = audit.moves.length;
  element('after').textContent = audit.remaining.length;
  element('after').className = audit.remaining.length ? 'warning' : 'clear';
  element('downloads').replaceChildren();
  for (const [filename, url] of Object.entries(urls)) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    link.textContent = filename.startsWith('source.') ? 'Исходный файл' : filename;
    element('downloads').append(link);
  }
  table('conflicts', ['Дата', 'Время', 'Минут', 'Пара', 'Общие ресурсы'],
    audit.conflicts.map((c) => [c.date, c.start + '–' + c.end, c.minutes, c.ids.join(' / '),
      c.reasons.map((r) => labels[r.kind] + ' ' + r.value).join(', ')]), 'Конфликтов нет.');
  table('moves', ['Занятие', 'Дата', 'Было', 'Предложено'],
    audit.moves.map((m) => [m.id, m.date, m.from + '–' + m.until, m.start + '–' + m.end]),
    audit.conflicts.length ? 'Подходящих окон нет.' : 'Переносы не требуются.');
  element('outcome').textContent = audit.remaining.length
    ? 'Требуют ручного решения: ' + audit.remaining.map((c) => c.ids.join(' / ')).join(', ')
    : 'Повторная проверка не выявила пересечений.';
  element('digest').textContent = 'SHA-256 исходных данных: ' + audit.inputSha256;
  element('result').hidden = false;
}

async function loadReport(fetchResult) {
  const current = ++revision;
  element('error').hidden = true;
  element('result').hidden = true;
  for (const url of blobs.splice(0)) URL.revokeObjectURL(url);
  try {
    const result = await fetchResult();
    if (current !== revision) return;
    if (result.files) {
      for (const [name, content] of Object.entries(result.files)) {
        const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
        blobs.push(url);
        result.urls[name] = url;
      }
    }
    show(result.name, result.audit, result.urls, !result.files);
  } catch (error) {
    if (current !== revision) return;
    element('error').textContent = error.message;
    element('error').hidden = false;
  }
}

async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Не удалось загрузить ' + url);
  return response.json();
}

async function published(name) {
  const dir = 'reports/' + name + '/';
  const source = 'source.' + name.split('.').at(-1).toLowerCase();
  const urls = Object.fromEntries([source, 'audit.md', 'audit.json', 'proposed.json'].map((file) => [file, dir + file]));
  const audit = await json(urls['audit.json']);
  if (audit.inputSha256 !== manifest.reports.find((r) => r.name === name).digest) {
    throw new Error('Версия отчёта изменилась. Обновите страницу.');
  }
  return { name, audit, urls };
}

function local(file) {
  element('reports').selectedIndex = -1;
  loadReport(async () => {
    const bytes = file ? await file.arrayBuffer() : new TextEncoder().encode(element('text').value);
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const digest = Array.from(hash, (n) => n.toString(16).padStart(2, '0')).join('');
    const filename = file?.name ?? '';
    return { name: filename || 'Введённые данные', urls: {}, ...createReports(bytes, filename, digest) };
  });
}

element('pick').onclick = () => element('file').click();
element('file').onchange = (event) => {
  const file = event.target.files[0];
  if (file) local(file);
  event.target.value = '';
};
element('paste').onclick = () => {
  const form = element('form');
  form.hidden = !form.hidden;
  if (!form.hidden) element('text').focus();
};
element('form').onsubmit = (event) => {
  event.preventDefault();
  local();
};
element('reports').onchange = (event) => loadReport(() => published(event.target.value));
element('text').value = 'id,date,start,end,room,teacher,group\nA,2027-01-15,09:00,10:30,101,T1,G1\nB,2027-01-15,10:00,11:00,101,T2,G2';
loadReport(async () => {
  manifest = await json('manifest.json');
  for (const { name } of manifest.reports) element('reports').add(new Option(name, name));
  return published(manifest.reports[0].name);
});
