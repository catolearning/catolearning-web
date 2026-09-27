# CatoLearning

Next.js (App Router) + TypeScript + TanStack Query. There is no backend
yet: every request is served by an in-memory mock API that lives in the
browser tab (a full page reload resets it to the seed data). The code is
structured so the real backend can be dropped in by changing each
feature's `services/` folder only.

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint     # includes the architecture boundary checks
npm run build    # also type-checks
```

Sign in with any role (student / instructor / admin) from the sign-in
modal. It's a role picker standing in for real Google auth.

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
    dashboard/      admin and instructor dashboards
    home/           landing page
  layouts/
    site/           student site chrome (navbar, footer, mobile tab bar)
    panel/          admin/instructor panel chrome (sidebar, topbar)
  shared/
    ui/             generic building blocks (Button, Modal, QueryState, Toast…)
    data-table/     searchable tables, CRUD drawer, picker modal
    query/          query keys, useApiMutation, QueryProvider
    lib/            cx, formatting, constants
    types.ts        Id, Role, User, Session…
  api/              http client (for the real backend) and the mock API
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
view/component ──► queries/ ──► services/ ──► api/mock   (today)
                                        └──► api/http.ts (later)
```

- **Components never import services or the mock API.** They call query
  hooks (`useCourses()`, `useCheckout()`…) and render `QueryState` for
  loading/error UI.
- **Query hooks** wrap services in TanStack Query. Each mutation lists the
  resources it changes (`shared/query/keys.ts`), so related screens —
  even in other features — refresh automatically.
- **Services** are async functions returning the feature's `types.ts`
  shapes. They hold the rules a backend owns: checkout computes the price
  server-side, deleting a library deletes its videos,
  `listMyEnrollments()` reads the session instead of taking a user id.
- **Mock API** (`src/api/mock/`): `seed.ts` (normalized seed rows), `db.ts`
  (tables + simulated latency), `relations.ts` (the joins a backend would
  do), `session.ts` (who's signed in).

## Rules (enforced by `npm run lint`)

1. `shared/` never imports from `features/`, `layouts/` or `app/`.
2. A feature imports another feature only through its public API:
   `import { useCourses } from '@/features/courses'`, never
   `'@/features/courses/queries/courses'`.
3. Only a feature's `services/` may import `@/api/mock`.
4. Routes in `app/` import feature views (`@/features/<name>/views/…`)
   and public APIs only.

### Adding a feature

1. Create `src/features/<name>/` with `types.ts`, `services/`, `queries/`,
   `views/` (copy an existing feature's files as a template).
2. Add its cache key root to `shared/query/keys.ts`.
3. Export what other features need from `index.ts`, and nothing else.
4. Add the route in `src/app/` rendering the view.

## Connecting the backend

1. Implement the endpoints listed at the top of each
   `src/features/*/services/*.ts` file, returning the shapes in that
   feature's `types.ts`.
2. Set `NEXT_PUBLIC_API_URL` (see `.env.example`) and swap each service
   body to `http` from `src/api/http.ts`, e.g.
   `export const listCourses = (f) => http.get<Course[]>('/courses', f)`.
3. Replace mock auth: `features/auth/services/auth.ts` → real Google OAuth
   + session cookie; `features/auth/authStore.tsx` then reads the session
   from `GET /auth/me` instead of localStorage. The role comes from the
   account, not the picker.
4. Move video uploads, analytics and signed playback URLs
   (`features/library/services/videos.ts`) behind server routes. The Bunny
   API key and token-signing key must never ship to the browser.
5. Sanitize `courseDescription` HTML on the server. It's rendered with
   `dangerouslySetInnerHTML`.
6. Enforce role checks server-side. `RequireRole` and the instructor
   "own courses only" filters are UX, not security.
7. Delete `src/api/mock/`.
