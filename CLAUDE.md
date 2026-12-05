# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Marketing site for Nexova (one-page home, no product pages) with a small CMS. The first version was converted from `_orig/Nexova IT Solutions.html` (kept untouched); the current design was ported from `Nexova_Website_Release.html`. Slim 4 + Twig + SQLite, single admin user, deployed to Railway via `Dockerfile`. No tests or linter configured.

## Commands

```
composer install
cp .env.example .env              # then set ADMIN_EMAIL / ADMIN_PASSWORD_HASH
php bin/hash-password.php "pw"    # prints the argon2id hash for ADMIN_PASSWORD_HASH
php bin/seed.php                  # seed industries/capabilities/steps/copy from database/seed/ (idempotent; bump COPY_REV in the script to overwrite page text, industries, capabilities and steps in existing DBs once)
php bin/seed.php --force          # WIPES industries/capabilities/steps and reseeds. Dev only, never on Railway.
composer start                    # php -S localhost:8080, router is public/index.php
```

In `.env`, the hash must be double-quoted with each `$` escaped as `\$` (dotenv would otherwise expand `$argon2id...`). On Railway paste it raw.

## Architecture

- **Single front controller** `public/index.php`: loads dotenv, starts the session, builds the PHP-DI container, registers Slim CSRF guard (persistent token mode) and all routes. Session save path is `$DATA_DIR/sessions`. CSRF token fields are exposed to every template as the Twig global `csrf`; all POST forms (public and admin) must include them.
- **Data dir** (`DATA_DIR`, default `./data`, `/data` on Railway) holds `app.db`, `uploads/` and `sessions/`. It must be a persistent volume in production, since the container filesystem is ephemeral. `Db::connect()` runs `database/schema.sql` (idempotent `CREATE IF NOT EXISTS`) on every connection, so adding a table means editing that file. There is no migration system, so changing an existing column needs a manual `ALTER`.
- **Uploads are not under `public/`**. They are served by `SiteController::upload` at `/uploads/{file}` with a content-type whitelist, `nosniff`, and a sandboxing CSP (matters for SVG). Admin accepts only PNG/JPG/WebP (validated with `getimagesizefromstring`, 2 MB); the seeded `pmo.svg` is the one trusted SVG.
- **Public pages**: `templates/base.twig` holds the head (title, description, canonical, Open Graph, JSON-LD), header and footer. `site.twig` is the one-page home, `legal.twig` renders `/privacy`, `/cookies`, `/terms` and `/disclaimer` from `templates/legal/`, and `notfound.twig` is a branded `noindex` 404. All extend `base`. `SiteController` builds the SEO data (organisation with a capability offer catalogue, website) and serves `/sitemap.xml` (with lastmod) and `/robots.txt`. Industry pages were retired: `/industries/{slug}` 301-redirects to `/#industries`. Responses on `*.railway.app` hosts carry `X-Robots-Tag: noindex`. `public/.htaccess` sets gzip and cache headers. `SITE_URL` (default `https://nexovaph.com`) is the canonical host. Set `REDIRECT_TO_SITE_URL=1` to 301 other hosts (such as www) to it, only once that host resolves to the service.
- **Design** ("Intelligence in Motion", ported from `Nexova_Website_Release.html`): paper background, ink, blue and lime, Arial plus monospace, no web fonts. CSS is `public/assets/site.css`, JS is `public/assets/site.js` (scroll progress, reveal, the four-chapter scroll story, capability and industry pickers, the agent demo, the project carousel, the contact form submit). All copy is server-rendered and the JS reads it from data attributes; the agent demo scenarios are hard-coded in `site.js` and are a local simulation only. Home sections and their sources: hero, ticker and approach (`s.*`), scroll story (`s.story{1-4}_*`), capabilities (`ai_services` table, shown in admin as Capabilities; `outcome` holds the short diagram label such as AI or API), agent demo, selected work (hard-coded in `site.twig`, images in `public/assets/work/`, PMO Hub is an HTML mock with sample data), industries (`industries` table, `title` and one-line `body` only), purpose (`s.about_*` plus `process_steps` titles), contact. The `products` and `services` tables and admin code remain but are not shown. There is no cookie banner: the only cookie is the essential session cookie, and the legal pages say so; keep them accurate if that changes. Image credits are in `CREDITS.txt`.
- **Editable settings** are defined once in `src/Support/SettingsSchema.php`. To add an editable text, add it there, use `{{ s.key }}` in the template, and add a default to `database/seed/settings.json` (new keys are filled in automatically by `bin/seed.php` on the next start; changed wording for existing keys needs a `COPY_REV` bump).
- **Contact form** (`ContactController`): honeypot field `website`, per-email and global flood limit, saves to `messages`, then emails via Symfony Mailer if `MAIL_DSN` is set. A mail failure is logged and never fails the request. The page JS posts it with `fetch` and expects `{ok,message}` JSON.
- **Admin** (`src/Admin/`, routes under `/admin`): `AuthMiddleware` guards the group. Login is env-based (`ADMIN_EMAIL` + `ADMIN_PASSWORD_HASH`), with 5 failures per IP per 15 minutes tracked in `login_attempts` (client IP from `X-Forwarded-For` because Railway proxies). `ProductController` handles products, features and logo upload. `ListController` is one config-driven CRUD for industries, capabilities (`ai_services`), services and steps (`ListController::CONFIG`). The service icon field is raw SVG rendered unescaped on the public page, so it is validated to a single `<svg>` with no scripts or handlers. Ordering uses a `sort` column, swapped by `Controller::reorder`.

## Deploy (Railway)

Uses the `Dockerfile` (php:8.4-apache; `docker/start.sh` binds Apache to `$PORT`, seeds if empty, chowns the volume). Required: a Volume mounted at `/data`, and variables `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, plus `MAIL_DSN`/`MAIL_FROM`/`MAIL_TO` for email. `DATA_DIR=/data` and `APP_ENV=production` are baked into the image. The volume limits the service to one replica.

## One-time extraction scripts

`bin/extract-seed.mjs` and `bin/extract-template.mjs` generated the first `database/seed/*`, `templates/site.twig` and CSS from `_orig/`. They are not part of the runtime and are now obsolete: re-running `extract-template.mjs` would overwrite the current `templates/site.twig` with the old design.
