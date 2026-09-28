# Домашние дела

Трекер домашних обязанностей для семьи: дневной чек-лист, повторяющиеся дела, отметка «кто сделал», статус дня (🤒 болезнь / 🥴 похмелье), комментарий к каждому дню и общая таблица по неделям/месяцам.

Стек: Next.js 16 (App Router, Server Actions), SQLite через встроенный `node:sqlite` (без нативных зависимостей), Tailwind CSS 4. Вход — один пароль из переменной окружения.

## Деплой на сервер

Нужны Docker с compose-плагином и домен, A-запись которого указывает на сервер (порты 80 и 443 открыты).

```bash
git clone <repo> homework-planer && cd homework-planer
cp .env.example .env    # заполните DOMAIN, ADMIN_PASSWORD, AUTH_SECRET (openssl rand -hex 32)
docker compose up -d --build
```

Caddy сам получит сертификат Let's Encrypt для `DOMAIN`. Обновление: `git pull && docker compose up -d --build`.

### Бэкап

База лежит в volume `app_data` (`/app/data/app.db` в контейнере):

```bash
docker compose exec app node -e "new (require('node:sqlite').DatabaseSync)('/app/data/app.db').exec(\"VACUUM INTO '/app/data/backup.db'\")"
docker compose cp app:/app/data/backup.db ./backup-$(date +%F).db
```

## Локальная разработка

Нужен Node.js ≥ 22.13.

```bash
npm install
cp .env.example .env.local   # задайте ADMIN_PASSWORD и AUTH_SECRET
npm run dev
npm test
```

База создаётся в `./data/app.db`; при первом запуске добавляются примеры дел.

## Переменные окружения

| Переменная | Назначение |
|---|---|
| `DOMAIN` | домен для Caddy |
| `ADMIN_PASSWORD` | пароль входа |
| `AUTH_SECRET` | секрет подписи сессии (≥ 16 символов) |
| `TZ` | часовой пояс, определяет «сегодня» (по умолчанию `Europe/Moscow`) |
| `DATABASE_PATH` | путь к файлу SQLite (по умолчанию `./data/app.db`) |
| `INSECURE_COOKIE=1` | разрешить cookie без HTTPS (только для теста по http) |
