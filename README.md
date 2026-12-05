# Sportak — интернет-магазин спортивных товаров

Каталог гантелей, скакалок и тренажёров с корзиной, оформлением заказа, доставкой, бонусной программой, промокодами и панелью администратора. База данных — Supabase (PostgreSQL).

## Архитектура

```
Браузер ──HTTPS──► nginx (шлюз, :443) ──► frontend (nginx + React-сборка)
                          │
                          └── /api/* ──► backend (Node.js + Express) ──HTTPS──► Supabase (PostgreSQL, функции RPC)
```

## Сервисы

| Сервис   | Технология                      | Внутренний порт | Продакшен-сервер |
|----------|---------------------------------|-----------------|------------------|
| nginx    | nginx 1.27 (reverse proxy, TLS) | 80 / 443        | сам nginx        |
| frontend | React 18 + Vite, раздача nginx  | 80              | nginx            |
| backend  | Node.js 22 + Express            | 3000            | node             |
| database | Supabase (PostgreSQL 17)        | облако          | Supabase         |

## Переменные окружения (только имена)

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `CACHE_TTL_SECONDS`. Шаблон — `.env.example`. Файл `.env` в репозиторий не попадает.

## Подготовка базы данных

В Supabase откройте SQL Editor и выполните по очереди файлы из `database/`: `01_schema.sql`, `02_functions.sql`, `03_seed.sql`.
Администратор по умолчанию: `admin@sportak.ru` / `Admin12345` (смените пароль перед публикацией).

## Запуск

1. `cp .env.example .env` и впишите URL проекта и publishable-ключ Supabase.
2. Сертификат для HTTPS (например, mkcert):
   ```
   mkcert -install
   mkcert -cert-file nginx/certs/sportak.localhost.pem -key-file nginx/certs/sportak.localhost-key.pem sportak.localhost
   ```
3. `docker compose up -d --build`
4. Откройте https://sportak.localhost

Остановка: `docker compose down`. Состояние контейнеров: `docker compose ps`.

## Разработка без Docker

```
cd backend  && npm install && npm run dev      # API на :3000 (переменные из .env)
cd frontend && npm install && npm run dev      # сайт на :5173, /api проксируется на :3000
cd backend  && npm test                         # тесты расчёта заказа
```

## Что нужно изменить для публикации на реальном сервере

Заменить `sportak.localhost` на домен в `nginx/nginx.conf`, выпустить настоящий сертификат (Let's Encrypt), задать переменные окружения на сервере, сменить пароль администратора, ограничить CORS и порты.
