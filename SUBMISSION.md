# Навигация для преподавателя

Campus Slot Audit ищет конфликты аудиторий, преподавателей и групп. Формат входа, локальный запуск и описание вклада приведены в [README.md](README.md). Использование ИИ задекларировано в [AI_MODELS.md](AI_MODELS.md).

## Quality CI

- [Workflow и актуальные запуски ветки main](https://github.com/Mamin8002/campus-slot-audit/actions/workflows/01-quality.yml?query=branch%3Amain)
- [Запуск с функциональными тестами и сверкой с поминутной моделью](https://github.com/Mamin8002/campus-slot-audit/actions/runs/47641813229)

В журнале функционального задания видны имена проверок и диагностика Node.js. Отдельное задание сверяет отчёт с независимым поминутным расчётом на 250 расписаниях и показывает номер сценария при расхождении. Обе команды можно повторить локально через `npm test` и `npm run test:oracle`.

Первый запуск выдал предупреждение Node.js `DEP0040` внутри `setup-node`. Версии GitHub Actions обновлены. Следующий запуск прошёл без этого предупреждения. [Изменения конфигурации](https://github.com/Mamin8002/campus-slot-audit/commit/8bf3055691be65c082cd25cfd50e6f909800bb7f) · [журнал повторной проверки](https://github.com/Mamin8002/campus-slot-audit/actions/runs/47641722513)

## Project CI

- [Workflow и история запусков](https://github.com/Mamin8002/campus-slot-audit/actions/workflows/02-project.yml)
- [Запуск с отчётом в Summary](https://github.com/Mamin8002/campus-slot-audit/actions/runs/47641813246) и [артефакт с Markdown и JSON](https://github.com/Mamin8002/campus-slot-audit/actions/runs/47641813246/artifacts/15984561281)
- [Публичный отчёт версии 1.0.0 и оба файла для скачивания](https://github.com/Mamin8002/campus-slot-audit/releases/tag/v1.0.0)

Workflow запускает программу на [контрольном расписании](data/week.json). Отчёт из запуска показывает 5 конфликтующих пар и интервалы, причины и ID занятий для каждой пары. При запуске по тегу задание публикации скачивает `schedule-audit` из этого же запуска и прикрепляет оба отчёта к релизу. На странице релиза есть ссылка на журнал создания файлов и точную версию входного расписания.
