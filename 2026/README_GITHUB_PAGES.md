# Cargo AI Research 2026 Dashboard

Инструкция для команды по публикации dashboard в GitHub Pages.

## Что уже подготовлено

- Статический dashboard лежит в [web](C:/Users/vital/Yandex.Disk/06_Cargointegrator/cargo-ai-research/2026/web)
- Генерация данных идет через [build_dashboard.py](C:/Users/vital/Yandex.Disk/06_Cargointegrator/cargo-ai-research/2026/scripts/build_dashboard.py)
- Локальный запуск идет через [serve_dashboard.ps1](C:/Users/vital/Yandex.Disk/06_Cargointegrator/cargo-ai-research/2026/scripts/serve_dashboard.ps1)
- Автодеплой настроен workflow [deploy-2026-dashboard.yml](C:/Users/vital/Yandex.Disk/06_Cargointegrator/cargo-ai-research/.github/workflows/deploy-2026-dashboard.yml)

## Настройка GitHub Pages

Сделать один раз после загрузки репозитория в GitHub:

1. Открыть репозиторий в GitHub.
2. Перейти в `Settings`.
3. Открыть раздел `Pages`.
4. В блоке `Build and deployment` выбрать:
   - `Source` -> `GitHub Actions`
5. Сохранить настройку.

После этого workflow сможет публиковать сайт автоматически.

## Как публиковать обновления

После изменения артефактов или UI:

1. Проверить dashboard локально.
2. Сделать commit.
3. Push в `main` или `master`.
4. GitHub Actions автоматически:
   - пересоберет `dashboard.json`
   - опубликует содержимое `2026/web` в GitHub Pages

Workflow срабатывает при изменениях в:

- `2025/output/**`
- `2026/output/**`
- `2026/scripts/**`
- `2026/web/**`
- `.github/workflows/deploy-2026-dashboard.yml`

## Локальная проверка перед push

Из папки [2026](C:/Users/vital/Yandex.Disk/06_Cargointegrator/cargo-ai-research/2026):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\refresh_dashboard.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\serve_dashboard.ps1
```

После этого открыть:

```text
http://localhost:8080
```

## Как проверить, что деплой прошел

1. Открыть вкладку `Actions` в GitHub.
2. Найти workflow `Deploy 2026 Dashboard`.
3. Убедиться, что job `build` и job `deploy` завершились со статусом `Success`.
4. Открыть опубликованный URL из окружения `github-pages`.

## Если сайт не обновился

Проверьте по порядку:

1. В `Settings -> Pages` выбран `GitHub Actions`.
2. Commit действительно попал в `main` или `master`.
3. В `Actions` нет ошибок в workflow.
4. Локально выполняется команда:

```powershell
python .\scripts\build_dashboard.py
```

5. После нее обновляется файл [dashboard.json](C:/Users/vital/Yandex.Disk/06_Cargointegrator/cargo-ai-research/2026/web/data/dashboard.json)

## Рекомендуемый рабочий цикл команды

После загрузки нового интервью:

1. Обновить `output/analysis`
2. Обновить `output/patterns`
3. Обновить `output/pmf`
4. Выполнить:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\refresh_dashboard.ps1
```

5. Проверить локально
6. Commit + push

Так GitHub Pages всегда будет показывать актуальный dashboard по discovery.
