const labels = { room: 'Аудитория', teacher: 'Преподаватель', group: 'Группа' };

function cell(value) {
  return value.replace(/[&<>`|*_\[\]\\~]/g, (character) => `&#${character.codePointAt(0)};`);
}

export function renderReport(audit, inputDigest) {
  const lines = [
    '# Аудит учебного расписания',
    '',
    `Проверено занятий: **${audit.lessons}** за **${audit.days}** дн.`,
    `Конфликтующих пар: **${audit.conflicts.length}**. Затронуто занятий: **${audit.affectedLessons}**.`,
    '',
    '| Причина | Число пар |',
    '| --- | ---: |',
    ...Object.entries(audit.counts).map(([kind, count]) => `| ${labels[kind]} | ${count} |`),
    '',
    'Пара с несколькими общими ресурсами учитывается в каждой соответствующей категории.',
    '',
  ];
  if (audit.conflicts.length === 0) {
    lines.push('Пересечений по аудиториям, преподавателям и группам не найдено.', '');
  } else {
    lines.push(
      '## Какие занятия перенести',
      '',
      '| Дата | Пересечение | Минуты | ID занятий | Причины |',
      '| --- | --- | ---: | --- | --- |',
    );
    for (const { ids, date, start, end, minutes, reasons } of audit.conflicts) {
      const detail = reasons.map(({ kind, value }) => `${labels[kind]}: ${cell(value)}`).join('; ');
      lines.push(`| ${date} | ${start}–${end} | ${minutes} | ${ids.map((id) => `\`${id}\``).join(', ')} | ${detail} |`);
    }
    lines.push('');
  }
  lines.push(`SHA-256 входного файла: \`${inputDigest}\``, '');
  return lines.join('\n');
}
