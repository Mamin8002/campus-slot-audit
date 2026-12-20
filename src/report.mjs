const labels = { room: 'Аудитория', teacher: 'Преподаватель', group: 'Группа' };

function cell(value) {
  return value.replace(/[&<>`|*_\[\]\\~]/g, (character) => `&#${character.codePointAt(0)};`);
}

export function renderReport(audit, inputDigest, plan) {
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
      '## Пересечения исходного расписания',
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
  if (plan) {
    lines.push('## Проверка после переносов', '',
      `Переносов: **${plan.moves.length}**. Осталось конфликтующих пар: **${plan.remaining.length}**.`, '');
    if (plan.moves.length) {
      lines.push('| Занятие | Дата | Было | Предложено |', '| --- | --- | --- | --- |');
      for (const move of plan.moves) {
        lines.push(`| \`${move.id}\` | ${move.date} | ${move.from}–${move.until} | ${move.start}–${move.end} |`);
      }
      lines.push('');
    }
    if (plan.remaining.length) {
      lines.push('Требуют ручного решения: ' + plan.remaining.map(({ ids }) => ids.join(' / ')).join(', '), '');
    }
  }
  lines.push(`SHA-256 входного файла: \`${inputDigest}\``, '');
  return lines.join('\n');
}
