# CatoLearning frontend

Next.js (App Router) + TypeScript + TanStack Query. There is no backend
yet: every request is served by an in-memory mock API that lives in the
browser tab (a full page reload resets it to the seed data). The code is
structured so the real backend can be dropped in by changing
`src/services/` only.

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint
npm run build    # also type-checks
```

Sign in with any role (student / instructor / admin) from the sign-in
modal. It's a role picker standing in for real Google auth.

## How data flows

```
component ──► query hook ──► service ──► mock DB  (today)
            src/queries    src/services  src/api/mock
                                    └──► HTTP API (later, via src/api/http.ts)
```

- **Components never import data or services directly.** They call query
  hooks (`useCourses()`, `useCheckout()`…) and render `QueryState` for
  loading/error UI.
- **Query hooks** (`src/queries/`) wrap services in TanStack Query. Each
  mutation lists the resources it changes, so related screens refresh
  automatically (see `useApiMutation` and `queries/keys.ts`).
- **Services** (`src/services/`) are async functions that return the
  types in `src/types/entities.ts`. They hold the business rules a backend
  owns: checkout computes the price server-side, deleting a library deletes
  its videos, `listMyEnrollments()` reads the session rather than taking a
  user id. **This is the only layer that changes when the backend arrives.**
- **Mock API** (`src/api/mock/`): `seed.ts` (normalized seed rows), `db.ts`
  (tables + simulated latency), `relations.ts` (the joins a backend would
  do), `session.ts` (who's signed in).

## Folder rules

| Folder | What goes there |
| --- | --- |
| `src/app/` | Routes only. Each page reads params and renders one view. |
| `src/components/ui/` | Generic building blocks (Button, Modal, QueryState…). No app data, no auth. |
| `src/components/auth/` | Sign-in modal, `RequireRole` gate. |
| `src/components/layout/` | Admin/instructor panel chrome. |
| `src/components/panel/` | Shared by the admin **and** instructor panels (course editor, video library, tables, shared views taking a `scope`). |
| `src/components/admin/`, `instructor/`, `student/` | Used by that area only. `views/` holds the one component each route renders. |
| `src/queries/` | TanStack Query hooks, one file per resource. |
| `src/services/` | Data access, one file per resource. |
| `src/store/` | Client state that isn't server data (session). |
| `src/hooks/` | Reusable React hooks. |
| `src/lib/` | Pure helpers (formatting, course stats, Bunny URLs). No React. |
| `src/types/` | Entity types shared by every layer. |

Each component lives in its own folder: `Name/Name.tsx`,
`Name.module.css`, `index.ts`.

## Connecting the backend

1. Implement the endpoints listed at the top of each `src/services/*.ts`
   file, returning the shapes in `src/types/entities.ts`.
2. Set `NEXT_PUBLIC_API_URL` (see `.env.example`) and swap each service
   body to `http` from `src/api/http.ts`, e.g.
   `export const listCourses = (f) => http.get<Course[]>('/courses', f)`.
3. Replace mock auth: `services/auth.ts` → real Google OAuth + session
   cookie; `store/authStore.tsx` then reads the session from `GET /auth/me`
   instead of localStorage. The role comes from the account, not the picker.
4. Move video uploads, analytics and signed playback URLs
   (`services/videos.ts`) behind server routes. The Bunny API key and
   token-signing key must never ship to the browser.
5. Sanitize `courseDescription` HTML on the server. It's rendered with
   `dangerouslySetInnerHTML`.
6. Enforce role checks server-side. `RequireRole` and the instructor
   "own courses only" filters are UX, not security.
7. Delete `src/api/mock/`.
