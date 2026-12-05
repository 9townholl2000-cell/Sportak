# Sportak: отчёт к практической работе

Интернет-магазин спортивных товаров (гантели, скакалки, тренажёры): каталог, корзина, заказы, доставка, бонусы, промокоды, панель администратора. База данных в Supabase (PostgreSQL), проект запускается в Docker Compose за HTTPS-шлюзом nginx по адресу `https://sportak.localhost`.

Репозиторий: https://github.com/9townholl2000-cell/Sportak. Скриншоты лежат в `deploy/screenshots/`.

## 1. Архитектура

![Архитектура](screenshots/architecture.png)

```
Браузер ──HTTPS :443──► nginx (шлюз) ──► frontend (nginx + сборка React)
                          │
                          └── /api/* ──► backend (Node.js + Express) ──HTTPS──► Supabase (PostgreSQL, RPC-функции)
```

- **nginx** принимает HTTPS, сжимает ответы (gzip), добавляет заголовки безопасности и решает, куда отправить запрос: страницы уходят во frontend, `/api/*` в backend.
- **frontend** отдаёт собранный React-сайт.
- **backend** считает стоимость заказа, кэширует каталог в памяти и обращается к базе через RPC-функции Supabase.
- **База данных** живёт в облаке Supabase, в Docker не запускается.

Схема базы данных (13 таблиц):

![ER-диаграмма](screenshots/er-diagram.png)

## 2. Сервисы

| Сервис   | Технология                          | Внутренний порт | Продакшен-сервер |
|----------|-------------------------------------|-----------------|------------------|
| nginx    | nginx 1.27 (reverse proxy, TLS)     | 80, 443 (443 и 80 открыты наружу) | сам nginx |
| frontend | React 18 + Vite, раздача через nginx | 80              | nginx            |
| backend  | Node.js 22 + Express                | 3000            | node             |
| database | Supabase (PostgreSQL 17)            | облако          | Supabase         |

## 3. Переменные окружения и секреты (только имена)

| Имя                 | Назначение                                           |
|---------------------|------------------------------------------------------|
| `SUPABASE_URL`      | адрес проекта Supabase                               |
| `SUPABASE_ANON_KEY` | publishable (anon) ключ Supabase                     |
| `CACHE_TTL_SECONDS` | время жизни кэша каталога на сервере                 |

Шаблон лежит в `.env.example`. Файл `.env` и сертификаты (`nginx/certs/*.pem`) в репозиторий не попадают, они перечислены в `.gitignore`.

## 4. Запуск и остановка

```
# 1. Подготовить переменные окружения (PowerShell: Copy-Item .env.example .env)
cp .env.example .env

# 2. Сертификат для HTTPS
mkcert -install
mkcert -cert-file nginx/certs/sportak.localhost.pem -key-file nginx/certs/sportak.localhost-key.pem sportak.localhost

# 3. Собрать и запустить
docker compose up -d --build

# Состояние контейнеров
docker compose ps

# Остановить
docker compose down
```

Перед первым запуском в Supabase SQL Editor нужно выполнить по очереди `database/01_schema.sql`, `database/02_functions.sql`, `database/03_seed.sql` (или один файл `database/setup_functions_and_seed.sql`, если таблицы уже созданы).

Структура проекта:

![Структура проекта](screenshots/project-structure.png)

## 5. Результаты

### Вывод `docker compose ps`

Все три контейнера работают, backend и frontend в статусе healthy; наружу открыты только порты 80 и 443 у nginx.

![docker compose ps](screenshots/docker-compose-ps.png)

### Страница проекта по HTTPS

Адрес `https://sportak.localhost`, в адресной строке замок и «Подключение защищено», предупреждения нет.

![https://sportak.localhost](screenshots/https-lock.png)

### Вкладка Network: запрос к API и заголовки ответа

Запрос `GET /api/products?hit=1&limit=8&sort=popular`. В заголовках ответа `X-Cache: HIT` (ответ взят из кэша backend), `Server-Timing: app;dur=0.7` (backend ответил за 0,7 мс; первый запрос к базе занимает около 860 мс), `Strict-Transport-Security`, `X-Content-Type-Options` и другие заголовки безопасности.

![Network](screenshots/network-api.png)

### Контейнеры в Docker Desktop

![Docker Desktop](screenshots/docker-desktop.png)

### База данных в Supabase

![Таблицы в Supabase](screenshots/supabase-tables.png)

![Схема связей в Supabase](screenshots/supabase-schema.png)

### Дополнительное задание: GitHub Actions

Workflow `.github/workflows/ci.yml` запускается при каждом push: тесты backend, сборка frontend, сборка Docker-образов. Все задания успешны.

![Запуск workflow](screenshots/github-actions-run.png)

![Список запусков](screenshots/github-actions-list.png)

## 6. Ошибки и способы их устранения

| Ошибка | Причина | Решение |
|--------|---------|---------|
| В PowerShell `cp .env.example .env` выдаёт ошибку | команда запущена не из папки проекта, либо PowerShell | перейти в папку проекта (`cd`) и выполнить `Copy-Item .env.example .env` |
| `npm test` пишет, что тесты не найдены | `node --test test/` не принимает папку | в `package.json` указано `node --test test/*.test.js` |
| Белая страница после перехода из корзины к входу | эффекты React возвращали не функцию | тела эффектов в `App.jsx` и `CartContext.jsx` переписаны в блочную форму |
| Браузер ругается на сертификат | сертификат не установлен в системе | выполнить `mkcert -install` и заново выпустить сертификат для `sportak.localhost` |
| База отвечает пустыми данными | таблицы и функции не созданы в новом проекте Supabase | выполнить SQL-файлы из `database/` в SQL Editor |
| Docker не собирает образы без сети | `npm ci` внутри сборки не может скачать пакеты | проверить интернет и прокси Docker Desktop, затем `docker compose up -d --build` |

## 7. Что изменить, чтобы опубликовать проект на реальном сервере

1. Купить домен и направить A-запись на IP сервера, заменить `sportak.localhost` на домен в `nginx/nginx.conf`.
2. Вместо mkcert выпустить настоящий сертификат (Let's Encrypt, certbot) и положить его в `nginx/certs/` или подключить через certbot.
3. Задать переменные окружения (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) на сервере, а не в репозитории.
4. Сменить пароль администратора, заданный в начальных данных базы, и ограничить CORS нужным доменом.
5. Закрыть на файрволе все порты, кроме 80 и 443, настроить резервные копии базы (перезапуск контейнеров уже включён через `restart: unless-stopped`).
