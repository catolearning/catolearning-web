# CLAUDE.md

CatoLearning is a course marketplace (an LMS). Students buy and watch video courses; admins run everything else (courses, the video library, educator profiles, enrollments, payments).
It is one Next.js 16 app (App Router, React 19, TS) with the frontend in `src/features` and the backend in `src/app/api` (Prisma 7 on Postgres).
Auth is Auth.js v5 with Google only. Payments go through Razorpay and video through Bunny Stream.
`README.md` covers setup and the architecture in prose. This file covers what you need to change code safely.

## Commands

```bash
npm run dev          # http://localhost:3000
npm run lint         # ESLint, including the architecture boundary rules. Run after every change.
npm run build        # Next build, which is also the type-check. Run before calling work done.
npx tsc --noEmit     # faster type-check while iterating
npm run db:migrate   # after editing prisma/schema.prisma (prisma migrate dev; regenerates the client)
npm run db:seed      # demo data, empty DB only
npx prisma generate  # regenerate src/generated/prisma if types look stale
npx prisma studio    # browse the DB
```

- There is **no test suite**. To verify a change, run `npm run lint`, then `npm run build`. For UI or flow changes, also run the app.
- Local Postgres comes from `compose.yaml`: the container is `catolearning-web-db` on port **5434**, and the data is in the volume `catolearning-web-db-data`. Start it with `docker compose up -d`. `docker compose down` keeps the data; `down -v` deletes it.
- `.env` holds real keys. Never print, commit or copy its values. `.env.example` lists the variables.
- Without Razorpay or Bunny keys, checkout and uploads return 503. That's expected and not a bug.

## Architecture: the data flow

```
view/component → queries/ (TanStack hooks) → services/ (http) → src/api/http.ts
  → src/app/api/**/route.ts → src/server/* (guard, schemas, serializers, prisma) → Postgres
```

Every feature in `src/features/<name>/` has the same shape:
`index.ts` (public API), `types.ts`, `services/`, `queries/`, `components/`, `views/`, `lib/`, `hooks/`. Only the parts the feature needs exist.
The features are auth, courses, library, enrollments, people, dashboard and home.

### Import boundaries (enforced by `npm run lint`; don't disable the rule, restructure instead)

1. Other code imports a feature only through `@/features/<name>`, never `@/features/<name>/queries/...`. Inside its own folder, a feature may deep-import itself.
2. Only `features/*/services/` may import `@/api/http`. Components and views use query hooks.
3. Only `src/server/` and `src/app/api/` may import `@/server/*` or `@/generated/*` (Prisma). Server files start with `import 'server-only'`.
4. `src/shared/` never imports from `features/`, `layouts/` or `app/`.
5. Pages in `src/app/` (outside `api/`) only render a feature view (`@/features/<name>/views/X`) or use a public API.

When a feature needs something from another feature, export it from that feature's `index.ts`. Keep `index.ts` minimal.

## Recipes

### New or changed API endpoint
1. Write `src/app/api/<path>/route.ts`. Export `GET`/`POST`/`PATCH`/`DELETE = route(handler, { roles: [...] })` from `@/server/guard`.
   - Leaving out `roles` means any signed-in user can call it. `{ public: true }` allows signed-out callers, and then `caller` is null. Management routes use `{ roles: ['admin'] }`.
   - `params` comes in already awaited inside `ctx.params`. Return a value to send JSON, or `undefined` to send 204.
2. Validate the body with `parseBody(req, schema)`, using a zod schema in `src/server/schemas.ts`. Schemas accept only fields the client may set. The server owns ids, timestamps, counts and **prices**.
3. Return data through a serializer in `src/server/serializers.ts`, with its matching `*Include`. Never return raw Prisma rows.
4. Throw `new ApiError(status, message)` from `@/api/errors` to send an error. Prisma not-found, unique and foreign-key errors are mapped to 404/409 automatically.
5. Add the client function in `features/<name>/services/` (one `http` call each) and a hook in `queries/`.

### New query or mutation hook
- Add cache keys **only** in `src/shared/query/keys.ts`. The first segment is the resource. `mine` keys include the user id.
- Build mutations with `useApiMutation(fn, [keys.x.all, ...])`. List **every** resource the write affects, including other features' (see `AFFECTED` in `features/courses/queries/courses.ts`). Otherwise other screens show stale data.
- Views wrap their content in `<QueryState queries={[...]}>` for loading and error UI.

### Schema change
Edit `prisma/schema.prisma`, run `npm run db:migrate -- --name <what_changed>`, then update the serializers, the feature's `types.ts`, and `seed-data.ts` if needed.
Commit the generated migration folder. `src/generated/` is git-ignored.

### New page
Add `src/app/<route>/page.tsx` that awaits `params` (it's a Promise in Next 16) and renders a view: `<CourseEditorView scope="admin" courseId={id} />`.
Route groups: `(student)` uses the site chrome, and `admin/` uses the panel shell from `src/layouts/panel`.

### New component
Use the folder `Name/Name.tsx`, `Name/Name.module.css` and `Name/index.ts` (`export { default } from './Name';`). Use a default export.
Add `'use client'` only when the file uses hooks or browser APIs.
Check `src/shared/ui/` (Button, Modal, Drawer, Toast, QueryState, FormField…) and `src/shared/data-table/` (CrudCollection, CollectionTable, RecordDrawer, PickerModal) before building a new one.

## Conventions and gotchas

- **API shapes use `_id`, the database uses `id`.** The serializers map between them. Frontend types (`features/*/types.ts`) are the API contract. Changing one means changing the matching serializer, and the reverse.
- **Security is enforced on the server only.** `RequireRole` in the UI is only there for UX. Every route must check roles itself. Checkout prices come from the DB, never the client. Course descriptions are sanitized with `sanitize-html` in the schemas. Bunny playback URLs are signed per request and only for lessons the caller may watch.
- Payments: `me/checkout` creates the Razorpay order and `me/checkout/verify` checks the signature, then fulfils it. `webhooks/razorpay` is the fallback for tabs closed before verify ran. Both call `fulfilOrder`/`failOrder` in `src/server/razorpay.ts`, so keep those idempotent. The webhook is the one route **not** wrapped in `route()`: it is signed by Razorpay, not a session.
- Roles: `student | admin` only. New Google accounts are students. `ADMIN_EMAILS` promotes users to admin on sign-in.
- **Educators are profiles, not users.** The `Educator` table (name, photo, bio) is separate from `User`, managed by admins and shown on courses. Educators never sign in, so don't add educator-scoped permissions.
- The video library (libraries + videos) is one pool shared by all admins; nothing in it belongs to an educator.
- Styling: CSS Modules plus the variables in `src/styles/tokens.css`. Use tokens, not hard-coded colors. Write mobile-first media queries with literal min-widths (640/768/1024/1280). There is no Tailwind.
- Class names: use `cx` from `@/shared/lib/cx`. Format prices and dates with `@/shared/lib/format`.
- Code style: single quotes, semicolons, 2-space indent, long lines (~140) are fine, `@/` path alias. Comments explain *why* in short `//` lines above the code. Match the density around you.
- `next.config.ts` `allowedDevOrigins` lists LAN IPs for testing on a phone. Add yours there if a device can't reach the dev server.

## Git

- Commit messages are imperative, sentence-case summaries with no prefix, e.g. "Add feature public APIs and enforce import boundaries".
- Don't commit `.env`, `src/generated/` or `.next/`.
