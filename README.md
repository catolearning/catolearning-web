# catolearning

Next.js (App Router) + TypeScript + TanStack Query on the frontend; the
backend is Next.js route handlers (`src/app/api`) over SQLite with
Prisma, Google sign-in via Auth.js, Razorpay for payments and Bunny Stream
for video.

```bash
cp .env.example .env      # then fill in the keys (see below)
npm install               # also generates the Prisma client
npm run db:migrate        # create/update tables (in the SQLite file prisma/dev.db)
npm run db:seed           # demo courses, students, payments (empty DB only)
npm run dev               # http://localhost:3000
npm run lint              # includes the architecture boundary checks
npm run build             # also type-checks
```

### Environment

| Variable | What it's for |
|---|---|
| `DATABASE_URL` | SQLite file, e.g. `file:./prisma/dev.db` (relative to the project folder) |
| `AUTH_SECRET` | Session signing — `npx auth secret` |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Google OAuth client. Redirect URI: `<site>/api/auth/callback/google` |
| `ADMIN_EMAILS` | Comma-separated emails that become admins on sign-in |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay API keys (test keys locally) |
| `RAZORPAY_WEBHOOK_SECRET` | Secret of the webhook pointed at `/api/webhooks/razorpay` (events `payment.captured`, `payment.failed`) |
| `BUNNY_LIBRARY_ID`, `NEXT_PUBLIC_BUNNY_LIBRARY_ID` | Bunny Stream video library id |
| `BUNNY_API_KEY` | That library's API key |
| `BUNNY_TOKEN_KEY` | Token authentication key. **Required**: every player link is signed with it, and lessons don't play without it |
| `NEXT_PUBLIC_BUNNY_CDN_HOSTNAME` | The library's CDN hostname (`vz-….b-cdn.net`), used to show video thumbnails |
| `UPLOAD_DIR` | Folder for admin-uploaded images (default `./uploads`) |

Without Razorpay or Bunny keys the app still runs; checkout and uploads
answer 503 until they're set.

### Accounts and roles

Everyone signs in with Google. New accounts are students; emails in
`ADMIN_EMAILS` become admins. Those are the only two roles: admins run
everything in `/admin`. Educators are profiles (name, photo, bio) that
admins manage on the Educators page and attach to courses; they don't sign
in. Seeded demo users have example emails, so nobody can sign in as them.

### Deploying (one VPS)

Every push to `main` runs `.github/workflows/deploy.yml`: lint, build the
standalone server (Turbopack's build cache, `.next/cache`, is kept between
runs, so small changes rebuild in about half the time), upload it to the VPS, and run `/opt/path/deploy-myapp`
there. That script is `deploy/deploy-release.sh` (copy it over when it
changes: `scp deploy/deploy-release.sh catolearning:/opt/path/deploy-myapp`).
It backs up the database (gzipped `pre-deploy-*.db.gz`, the newest 20 kept), runs `prisma migrate deploy` when migrations are
pending (stopping the app for it: SQLite needs the lock; when the release's
`prisma/migrations` matches the running one's, it skips installing Prisma
altogether, which saves ~50s of full CPU on the server), switches
`/opt/app/current` to the new release, restarts it under pm2 (`myapp`, bound
to 127.0.0.1:3000) and rolls back if `/api/health` doesn't answer. The last 3
releases are kept.

On the server:

- The env file is `/opt/path/env` (never in the repo). The database and
  uploads live outside the app folder so deploys never touch them:
  `DATABASE_URL="file:/var/lib/catolearning/catolearning.db"` and
  `UPLOAD_DIR=/var/lib/catolearning/uploads`. `AUTH_TRUST_HOST=true` is
  needed behind nginx, or Auth.js rejects the host and nobody can sign in.
- `NEXT_PUBLIC_*` values are inlined at build time, so they're GitHub Actions
  variables (`NEXT_PUBLIC_SITE_URL`, the Bunny ones), not server env.
- nginx: `deploy/nginx/catolearning.com.conf` (site, TLS by Certbot) and
  `deploy/nginx/catolearning-limits.conf` (rate limits, gzip). Run
  `nginx -t && systemctl reload nginx` after editing. nginx does all the
  compressing: the app has `compress: false`, and the workflow gzips
  `.next/static` at build time for `gzip_static`, so the one CPU stays free.
- pm2's logs are rotated by the system's logrotate (`deploy/logrotate-pm2` is
  `/etc/logrotate.d/pm2`), not the pm2-logrotate module (a ~60 MB process).
  `deploy/nginx/catolearning-www.conf` redirects `www.catolearning.com` (DNS A record
  in Namecheap) to `catolearning.com`; one certificate covers both names.
- Firewall: ufw allows only SSH, 80 and 443.
- Backups: `deploy/backup.sh` is `/usr/local/bin/catolearning-backup`, run
  nightly by `/etc/cron.d/catolearning-backup`, into
  `/var/lib/catolearning/backups` (14 days). It also encrypts each copy with
  `/root/catolearning-backup.key` and uploads it to the Bunny Storage zone's
  `backups/` folder, so they survive losing the VPS. Keep a copy of that key
  off the server (a password manager): without it the off-site copies can't be
  opened. Restore: stop the app, `gunzip` a copy over the database file (an
  off-site one first goes through the `openssl enc -d` line in the script),
  start it again.
- In the Bunny library's security settings: turn on embed view token
  authentication, add your domain to Allowed domains and block direct URL
  access, leave MP4 fallback off, and turn on MediaCage DRM (then check
  playback on an iPhone).
- Razorpay: live keys in the env file, and a webhook on
  `https://<domain>/api/webhooks/razorpay` for `payment.captured` and
  `payment.failed`, with its secret as `RAZORPAY_WEBHOOK_SECRET`.

## Structure: one folder per feature

Everything about one feature lives in one folder, so a change to "courses"
or "the video library" happens in one place.

```
src/
  app/              routes only — each page renders one feature view
  features/
    auth/           session, sign-in modal, RequireRole gate
    courses/        catalog, course page, course editor
    library/        video library, uploads, Bunny video settings
    enrollments/    checkout, my enrollments, player, progress, admin enrollments & payments
    people/         educators and students
    dashboard/      admin dashboard
    home/           landing page
  layouts/
    site/           student site chrome (navbar, footer, mobile tab bar)
    panel/          admin panel chrome (sidebar, topbar)
  shared/
    ui/             generic building blocks (Button, Modal, QueryState, Toast…)
    data-table/     searchable tables, CRUD drawer, picker modal
    query/          query keys, useApiMutation, QueryProvider
    lib/            cx, formatting, constants
    types.ts        Id, Role, User, Session…
  api/              http client and ApiError
  server/           server only: Prisma client, auth, route guard,
                    serializers, Bunny and Razorpay clients
  app/api/          API route handlers, one per endpoint
  generated/        Prisma client (generated, git-ignored)
prisma/             schema, migrations, seed
```

Every feature has the same shape. Only the parts it needs exist:

```
features/<name>/
  index.ts          public API — the only thing other code may import
  types.ts          its entities (part of the backend contract)
  services/         async data access, one file per resource
  queries/          TanStack Query hooks wrapping the services
  components/       its UI pieces (Name/Name.tsx + Name.module.css + index.ts)
  views/            one component per route; app/ pages render these
  lib/, hooks/      pure helpers and React hooks used only by this feature
```

## How data flows

```
view/component ──► queries/ ──► services/ ──► api/http.ts ──► app/api/**/route.ts ──► server/ ──► SQLite
```

- **Components never import services or the http client.** They call query
  hooks (`useCourses()`, `useCheckout()`…) and render `QueryState` for
  loading/error UI.
- **Query hooks** wrap services in TanStack Query. Each mutation lists the
  resources it changes (`shared/query/keys.ts`), so related screens —
  even in other features — refresh automatically.
- **Services** are async functions returning the feature's `types.ts`
  shapes, one `http` call each (checkout and video upload also drive the
  Razorpay widget and a TUS upload to Bunny).
- **API routes** wrap their handler in `route()` (`src/server/guard.ts`),
  which resolves the signed-in caller, enforces the allowed roles, and
  turns thrown `ApiError`s and validation errors into `{ message }`
  responses. Request bodies are validated with zod (`src/server/schemas.ts`);
  rows are mapped to the `types.ts` shapes in `src/server/serializers.ts`.
- **Security lives on the server.** `RequireRole` in the UI is only UX:
  the routes check roles,
  price checkout themselves, sanitize course descriptions, and only return
  playback URLs for lessons the caller may watch. Those URLs are built and
  signed per request.

## Rules (enforced by `npm run lint`)

1. `shared/` never imports from `features/`, `layouts/` or `app/`.
2. A feature imports another feature only through its public API:
   `import { useCourses } from '@/features/courses'`, never
   `'@/features/courses/queries/courses'`.
3. Only a feature's `services/` may import `@/api/http`, and only
   `src/server/` and `src/app/api/` may import `@/server` or the
   generated Prisma client.
4. Routes in `app/` import feature views (`@/features/<name>/views/…`)
   and public APIs only.

### Adding a feature

1. Create `src/features/<name>/` with `types.ts`, `services/`, `queries/`,
   `views/` (copy an existing feature's files as a template).
2. Add its cache key root to `shared/query/keys.ts`.
3. Export what other features need from `index.ts`, and nothing else.
4. Add the route in `src/app/` rendering the view.

### Adding an endpoint

1. Add the route handler under `src/app/api/`, wrapped in `route()` with
   the roles allowed to call it.
2. Validate the body with a zod schema and return a serializer's output.
3. Call it from the feature's service with `http`.
4. Schema change: edit `prisma/schema.prisma`, then `npm run db:migrate`.
