# Campus Slot Audit · повторная сдача

[**Открыть готовые отчёты и проверить свой файл**](https://mamin8002.github.io/campus-slot-audit/) · [Релиз 2.0.0 с журналами и отчётами](https://github.com/Mamin8002/campus-slot-audit/releases/tag/v2.0.0) · [Скачать архив результатов CI](https://github.com/Mamin8002/campus-slot-audit/releases/download/v2.0.0/schedule-audit.zip)

## Что доработано после замечания о фиксированном входе

В первой версии Project CI читал один JSON. Теперь можно передать собственное расписание через параметры запуска без правок в репозитории. Пакетный запуск автоматически находит CSV и JSON в `data/`. В браузере любой посетитель может проверить файл или вставить данные. Добавлены поиск доступного времени, экспорт нового расписания и повторный аудит. [Изменения после первой сдачи](https://github.com/Mamin8002/campus-slot-audit/compare/v1.0.0...v2.0.0)

## Как проверить за минуту

1. На странице проекта выберите `workshops.csv`. В отчёте видны 12 занятий и 4 конфликтующие пары. Занятия W1 и W2 занимают один зал с 09:45 до 10:30. Для W2 предложено 10:30–11:30.
2. Скачайте [предложенное расписание](https://mamin8002.github.io/campus-slot-audit/reports/workshops.csv/proposed.json) и откройте его кнопкой **Открыть свой файл**. Проверка покажет 12 занятий и 0 пересечений.
3. Нажмите **Вставить данные** и проверьте два занятия в аудитории 101. Измените аудиторию второй строки на 102 и повторите расчёт. Число пар изменится с 1 на 0.

## Результаты Project CI

| Вход | Занятий | Пар до | Переносов | Пар после | Свидетельство |
| --- | ---: | ---: | ---: | ---: | --- |
| [week.json](data/week.json) | 8 | 5 | 4 | 0 | [Отчёт JSON](https://mamin8002.github.io/campus-slot-audit/reports/week.json/audit.json) |
| [workshops.csv](data/workshops.csv) | 12 | 4 | 4 | 0 | [Отчёт JSON](https://mamin8002.github.io/campus-slot-audit/reports/workshops.csv/audit.json) |
| CSV из параметра `schedule` | 3 | 1 | 1 | 0 | [Ручной запуск](https://github.com/Mamin8002/campus-slot-audit/actions/runs/50627693550) · [Артефакт](https://github.com/Mamin8002/campus-slot-audit/actions/runs/50627693550/artifacts/17366222919) |

В ручном запуске переданы следующие строки. Они вызвали пересечение R1 и R2 на 20 минут. Программа предложила для R2 интервал 11:00–12:00.

```csv
id,date,start,end,room,teacher,group
R1,2027-03-19,10:00,11:00,301,T1,G1
R2,2027-03-19,10:40,11:40,301,T2,G2
R3,2027-03-19,11:00,12:00,302,T3,G1
```

[Project CI](https://github.com/Mamin8002/campus-slot-audit/actions/workflows/02-project.yml) · [Успешная сборка и публикация двух наборов](https://github.com/Mamin8002/campus-slot-audit/actions/runs/50627674991) · [Манифест последней публикации](https://mamin8002.github.io/campus-slot-audit/manifest.json)

У каждого опубликованного отчёта есть ссылка на создавший его запуск, входной файл и его SHA-256. В архиве релиза лежат исходные данные, таблицы Markdown, JSON и готовые варианты расписаний. Архив доступен без авторизации. Артефакты Actions хранятся 90 дней и могут требовать входа в GitHub.

## Quality CI и проверка версии

[Quality CI](https://github.com/Mamin8002/campus-slot-audit/actions/workflows/01-quality.yml) · [Успешная проверка новых функций](https://github.com/Mamin8002/campus-slot-audit/actions/runs/50627674844) · [Последние проверки main](https://github.com/Mamin8002/campus-slot-audit/actions/workflows/01-quality.yml?query=branch%3Amain)

В [релизе 2.0.0](https://github.com/Mamin8002/campus-slot-audit/releases/tag/v2.0.0) собраны ссылки на Project CI и успешный Quality CI того же коммита. Функциональное задание проверяет CLI, чтение CSV и JSON, ошибки формата, переносы, случай полностью занятого дня и повторный импорт. Второе задание сверяет конфликты с независимой поминутной моделью на 250 расписаниях. При расхождении журнал показывает номер сценария.

Предупреждение Node.js `DEP0040` в раннем запуске устранено обновлением GitHub Actions. [Исправление](https://github.com/Mamin8002/campus-slot-audit/commit/8bf3055691be65c082cd25cfd50e6f909800bb7f) · [Повторная проверка](https://github.com/Mamin8002/campus-slot-audit/actions/runs/47641722513)

[Локальный запуск, ограничения и устройство алгоритма](README.md) · [Декларация моделей](AI_MODELS.md)
