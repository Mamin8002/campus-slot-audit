# Навигация для преподавателя

Campus Slot Audit ищет конфликты аудиторий, преподавателей и групп. Формат входа, локальный запуск и описание вклада приведены в [README.md](README.md). Использование ИИ задекларировано в [AI_MODELS.md](AI_MODELS.md).

## Quality CI

[Workflow и история запусков](https://github.com/Mamin8002/campus-slot-audit/actions/workflows/01-quality.yml)

В журнале функционального задания видны имена проверок и диагностика Node.js. Отдельное задание сверяет отчёт с независимым поминутным расчётом на 250 расписаниях и показывает номер сценария при расхождении. Обе команды можно повторить локально через `npm test` и `npm run test:oracle`.

## Project CI

[Workflow и история запусков](https://github.com/Mamin8002/campus-slot-audit/actions/workflows/02-project.yml)

Workflow запускает программу на [демонстрационном расписании](data/week.json). Отчёт из запуска показывает 5 конфликтующих пар и интервалы, причины и ID занятий для каждой пары. Markdown виден в Summary, оба файла загружаются в артефакт `schedule-audit`.
