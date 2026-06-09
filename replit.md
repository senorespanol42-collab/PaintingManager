# PaintingManager

Telegram Mini-App для управления каталогом творческих работ и публикации на торговых площадках. Полностью на русском языке.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, proxied at /api)
- `pnpm --filter @workspace/painting-manager run dev` — run the frontend (port 25986, proxied at /)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS + shadcn/ui + framer-motion
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Telegram: @twa-dev/sdk

## Where things live

- `lib/api-spec/openapi.yaml` — API contracts (source of truth)
- `lib/db/src/schema/` — DB tables: categories.ts, items.ts, publications.ts
- `artifacts/api-server/src/routes/` — categories, items, platforms, stats
- `artifacts/api-server/uploads/` — uploaded item images (served at /api/uploads/)
- `artifacts/painting-manager/src/pages/` — dashboard, catalog/, categories/

## Architecture decisions

- Image upload is handled outside codegen (multer + /api/items/:id/image) because multipart/form-data schema generation causes File/Blob type errors in Zod's Node context
- Platform definitions are hardcoded in the server (avito, artmajeur, vk, telegram, instagram, facebook) — actual API calls to these platforms are not implemented; the publication record is created in the DB
- enabledPlatforms stored as JSON string in PostgreSQL (TEXT column) for simplicity
- All UI text is 100% Russian

## Product

- **Каталог**: Manage items across dynamic categories (paintings, bags, t-shirts, etc.). Each item has name, price, gallery/location, photo, and status.
- **Категории**: Create/rename/delete categories; configure which platforms each category can publish to.
- **Статусы**: "На продаже" → "Продано" → "Получено" (money received)
- **Публикация**: One-tap publish to Авито, ArtMajeur, ВКонтакте, Telegram, Instagram, Facebook
- **Статистика**: Dashboard with totals, revenue, views across all platforms

## User preferences

- UI 100% in Russian
- Material Design 3 aesthetic, blue accent color
- Large touch targets for Boomer-friendly UX

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after changing openapi.yaml, then `pnpm run typecheck:libs` before checking artifact packages
- Image files are stored on disk in `artifacts/api-server/uploads/` — these do not persist between deployments unless object storage is configured
- The `@twa-dev/sdk` package is required for Telegram WebApp integration

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
