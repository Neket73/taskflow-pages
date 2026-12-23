# Taskflow

[Открыть сайт](https://neket73.github.io/taskflow-pages/) · [Сборки и публикации](https://github.com/Neket73/taskflow-pages/actions/workflows/pages.yml) · [Исходная версия](https://github.com/Neket73/taskflow-pages/tree/before)

![Статус автоматической проверки и публикации](https://github.com/Neket73/taskflow-pages/actions/workflows/pages.yml/badge.svg)

Учебный планировщик задач на JavaScript с PostgreSQL. Создайте аккаунт, введите задачу, выберите приоритет и нажмите «Добавить». Отметка слева меняет статус, карандаш открывает редактирование. Фильтры и сортировка работают без перезагрузки. Прогресс рассчитывается по всему списку.

Для демонстрации подтверждение почты отключено. Используйте отдельный пароль и учебные данные. Для работы с реальными пользователями настройте [собственный SMTP](https://supabase.com/docs/guides/auth/auth-smtp) и включите проверку адреса в Supabase Auth.

![Интерфейс с приоритетами и прогрессом](docs/after.png)

## Где работает приложение

GitHub хранит код и историю изменений. GitHub Actions проверяет проект и собирает статические файлы. GitHub Pages отправляет эти файлы браузеру. Серверная часть размещена в Supabase. Auth проверяет почту и пароль, PostgREST принимает запросы к таблице задач, а PostgreSQL применяет правила доступа RLS. Браузер передаёт токен сессии по HTTPS.

![Архитектура сервисов](docs/architecture.svg)

| Файл или каталог | Назначение |
| --- | --- |
| [index.html](index.html), [styles.css](styles.css), [app.js](app.js) | Экраны, события, работа с сессией и API |
| [src/tasks.js](src/tasks.js) | Отбор, сортировка, проверка текста и расчёт прогресса |
| [src/config.js](src/config.js) | Проверка URL и типа публичного ключа для сборки |
| [supabase/schema.sql](supabase/schema.sql) | Таблица, ключи, индекс, политики и триггер |
| [tests](tests) | Модульные, браузерные и интеграционные тесты |
| [scripts](scripts) | Временный тестовый сервер и проверка настроек |
| [.github/workflows/pages.yml](.github/workflows/pages.yml) | Автоматическая проверка, сборка и выпуск |

## Как показать CI/CD

1. Измените заголовок «Мои задачи» в `index.html`. Сохраните файл и отправьте изменение в основную ветку.

   ```bash
   git add index.html
   git commit -m "Обновить заголовок списка задач"
   git push origin main
   ```

2. Откройте [Actions](https://github.com/Neket73/taskflow-pages/actions) и выберите запуск по сообщению коммита. Локальный commit сам по себе ничего не отправляет на GitHub.
3. В задании **Tests and build** видны установка зависимостей, ESLint, 3 модульных теста, сборка тестовой версии и 3 сценария Playwright и API. Тесты запускают временные PostgreSQL, Supabase Auth и PostgREST. Они не записывают данные в рабочую базу.
4. После успешной проверки основной ветки Vite повторно собирает сайт с публичными параметрами Supabase. **Deploy to GitHub Pages** публикует каталог `dist` и сравнивает [revision.txt](https://neket73.github.io/taskflow-pages/revision.txt) с SHA коммита. При сбое тестов предыдущая публикация остаётся доступной.
5. Для запуска без нового коммита откройте [Taskflow CI and Pages](https://github.com/Neket73/taskflow-pages/actions/workflows/pages.yml), выберите **Run workflow**, ветку **main** и подтвердите запуск. В pull request выполняется только проверка, без публикации.

Примеры из истории проекта — [сбой из-за пропущенного модуля](https://github.com/Neket73/taskflow-pages/actions/runs/51279236634), [успешная повторная сборка](https://github.com/Neket73/taskflow-pages/actions/runs/51279258814) и [публикация изменённой версии](https://github.com/Neket73/taskflow-pages/actions/runs/51280822517).

## Локальный запуск

Для клиентской части используется Node.js 24 и npm. В рабочей копии с заполненным `.env.local` достаточно выполнить `npm ci` и `npm run dev`. После клонирования скопируйте `.env.example` в `.env.local` и укажите URL и **publishable key** своего проекта Supabase.

Для полностью изолированной демонстрации на Linux x86-64 с PostgreSQL и его утилитами, curl, tar, xz, openssl и Node.js 24 можно обойтись без облачной базы.

```bash
npm ci
bash scripts/ci.sh serve
```

Откройте http://127.0.0.1:4173/ и создайте учебный аккаунт. После остановки процесса временная база удаляется. Не запускайте скрипт от root.

## Проверки

Команда `npm test` выполняет три простых проверки из [tasks.test.js](tests/tasks.test.js). Одна готовая задача из двух даёт 50 %, фильтр оставляет только активные задачи, а строка из пробелов отклоняется.

Полный запуск `npm run ci` добавляет три сценария из [tasks.spec.js](tests/tasks.spec.js). Проверяются вход после выхода, сохранение задачи после перезагрузки и запрет чтения чужой задачи через API.

```bash
npm run lint
npm test
npx playwright install --with-deps chromium --only-shell
npm run ci
```

Последняя команда рассчитана на Linux x86-64. Она использует порты 4173 и 55321–55324 на loopback и проверяет контрольные суммы загруженных компонентов. Если Chromium установлен в системе, можно использовать `CHROMIUM_PATH=/usr/bin/chromium npm run ci` вместо скачивания браузера.

## Настройка собственной копии

1. Создайте отдельный проект Supabase и один раз запустите [схему](supabase/schema.sql) в SQL Editor на пустой схеме public. Рабочая база этого репозитория уже подготовлена. Повторно выполнять SQL на ней не нужно.
2. В Auth укажите Site URL с полным путём к GitHub Pages, включая имя репозитория и завершающий слеш. Включите вход по электронной почте и паролю.
3. В GitHub → Settings → Secrets and variables → Actions → Variables добавьте `VITE_SUPABASE_URL` и `VITE_SUPABASE_PUBLISHABLE_KEY` вида `sb_publishable_…`. Эти параметры становятся доступны браузеру. Никогда не передавайте пароль PostgreSQL, ключ service_role или sb_secret_… клиентскому коду.
4. В Settings → Pages выберите GitHub Actions. Запустите workflow в основной ветке. Изменения SQL рабочей базы применяются отдельно от публикации сайта.

## Карта сайта

![Экраны и действия пользователя](docs/sitemap.svg)

## База данных

![ER-диаграмма PostgreSQL](docs/er.svg)

У одного пользователя от нуля до многих задач. У каждой задачи ровно один владелец. PostgreSQL проверяет `auth.uid() = user_id`. Разрешено изменять только текст, приоритет и признак выполнения. Удаление пользователя каскадно удаляет его задачи.

## Исходный проект

За основу взят [CosmicDinosaur/to-do-list-app-supabase](https://github.com/CosmicDinosaur/to-do-list-app-supabase/tree/07892acd280b5e9c22cd014167da3f46dfbed844) под [лицензией MIT](LICENSE). Сохранены исходная история Git и уведомление об авторских правах. Добавлены русскоязычный интерфейс, приоритеты, фильтры, прогресс, сборка Vite, проверки доступа, автоматические тесты и выпуск через GitHub Actions.

[Снимок до изменений](docs/before.png) · [Снимок после изменений](docs/after.png) · [Сравнить код](https://github.com/Neket73/taskflow-pages/compare/before...main)
