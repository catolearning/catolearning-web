# CLAUDE.md

CatoLearning is a course marketplace (an LMS). Students buy and watch video courses; admins run everything else (courses, the video library, educator profiles, enrollments, payments).
It is one Next.js 16 app (App Router, React 19, TS) with the frontend in `src/features` and the backend in `src/app/api` (Prisma 7 on SQLite).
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
- The database is SQLite: locally the git-ignored file `prisma/dev.db` (`DATABASE_URL="file:./prisma/dev.db"`), opened through `@prisma/adapter-better-sqlite3`. There is no database service to start. Production is one DigitalOcean VPS with the file outside the app folder (see README "Deploying").
- `prisma migrate diff` writes SQLite JSON defaults unquoted (`DEFAULT []`), which SQLite rejects. Check new migrations and quote them (`DEFAULT '[]'`).
- `.env` holds real keys. Never print, commit or copy its values. `.env.example` lists the variables.
- Without Razorpay or Bunny keys, checkout and uploads return 503. That's expected and not a bug.

## Architecture: the data flow

```
view/component → queries/ (TanStack hooks) → services/ (http) → src/api/http.ts
  → src/app/api/**/route.ts → src/server/* (guard, schemas, serializers, prisma) → SQLite
```

Every feature in `src/features/<name>/` has the same shape:
`index.ts` (public API), `types.ts`, `services/`, `queries/`, `components/`, `views/`, `lib/`, `hooks/`. Only the parts the feature needs exist.
The features are auth, courses, library, enrollments, people, dashboard, home and tests (UGC NET mock tests).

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
Route groups: `(student)` uses the site chrome, `(learn)` (the course player) has none, and `admin/` uses the panel shell from `src/layouts/panel`.

### New component
Use the folder `Name/Name.tsx`, `Name/Name.module.css` and `Name/index.ts` (`export { default } from './Name';`). Use a default export.
Add `'use client'` only when the file uses hooks or browser APIs.
Check `src/shared/ui/` (Button, Modal, Drawer, Toast, QueryState, FormField, ImageField, RichTextEditor…) and `src/shared/data-table/` (CrudCollection, CollectionTable, RecordDrawer, PickerModal) before building a new one.

## Conventions and gotchas

- **API shapes use `_id`, the database uses `id`.** The serializers map between them. Frontend types (`features/*/types.ts`) are the API contract. Changing one means changing the matching serializer, and the reverse.
- **Security is enforced on the server only.** `RequireRole` in the UI is only there for UX. Every route must check roles itself. Checkout prices come from the DB, never the client. Course descriptions are sanitized with `sanitize-html` in the schemas. Bunny playback URLs are always signed (10-minute links, `embedUrl` in `src/server/bunny.ts`, refetched every `LINK_REFRESH_MS`) and only built for lessons the caller may watch, and locked lessons are sent without `videoMeta` so their Bunny GUIDs stay private; without `BUNNY_TOKEN_KEY` they're null, never unsigned. The student player overlays a moving watermark (name + email) on the video; it isn't shown in the Bunny player's own fullscreen.
- Payments: `me/checkout` creates the Razorpay order and `me/checkout/verify` checks the signature, then fulfils it. `webhooks/razorpay` is the fallback for tabs closed before verify ran. Both call `completeOrder`/`failOrder` in `src/server/razorpay.ts`, so keep those idempotent. `completeOrder` only enrolls once Razorpay reports the payment *captured* (it captures authorized ones itself), since a valid signature only proves authorization. The webhook is the one route **not** wrapped in `route()`: it is signed by Razorpay, not a session.
- **The course player** (`features/enrollments/views/PlayerView`) talks to Bunny's iframe over the player.js postMessage protocol (`shared/ui/LessonEmbed/BunnyEmbed.tsx`): `timeupdate`/`ended` events in, `setCurrentTime`/`play` out, and the `t` URL param to start mid-video (it's outside the signed part of the link). It resumes the last lesson and second from localStorage (`lib/playerMemory.ts`), ticks a lesson off at 90% watched, and offers the next lesson when one ends. The seed YouTube samples only play. Students rate courses from the player (`POST /api/me/ratings/[courseId]`, enrolled only). The player lives in the `(learn)` route group, outside the site shell: no navbar, footer or mobile tab bar, just its own top bar. Shortcuts: N/P next and previous lesson, T theater mode. On wide screens it's laid out like Udemy: a pinned top bar, the video edge to edge on a dark band, and the course content as a full-height panel flush right (its ✕ and T hide it). Fullscreen is the Bunny player's own (a deliberate choice: the watermark, which lives on our page, doesn't show inside it); on touch devices `useLandscapeInFullscreen` locks the screen to landscape while it lasts. Holding a phone sideways fills the screen with the video too, except right after the student shrinks it from fullscreen (`autoFill`, back on once the phone is upright). It has two looks, switched from its top bar and remembered: light with a dark top bar and video band (`.ink`) by default, and a soft charcoal dark (`.dark`). Both re-point the colour tokens in `PlayerView.module.css`, so components inside must use tokens like `--color-surface` and `--color-primary-text`, not `--color-white`, for surfaces and blue text.
- **Every API request is logged** (except successful mock test answer saves) for the admin Logs page: `route()` calls `recordRequest` (`src/server/logs.ts`) after building the response, without awaiting it, so logging never slows or breaks a request. Routes not wrapped in `route()` (the Razorpay webhook) call it themselves. Logs keep method, URL, status, duration, IP, user agent, user id and the error; never add request bodies or headers with secrets. Rows older than 7 days are pruned.
- **SQLite has no list columns.** Id lists (`Library.videoIds`, `Progress.lessonCompleted`) are `Json` columns: read them through `idList()` from `@/server/db` and write whole arrays (there's no `push` or `has`). There's no `mode: 'insensitive'` either; `contains` already ignores ASCII case.
- Roles: `student | admin` only. New Google accounts are students. `ADMIN_EMAILS` promotes users to admin on sign-in.
- **Students get one device at a time.** The `signIn` event in `src/server/auth.ts` deletes a student's older sessions (admins are exempt); the signed-out device notices within a minute (`SessionProvider refetchInterval` in `features/auth/authStore.tsx`) and is told why.
- **Educators are profiles, not users.** The `Educator` table (name, photo, bio) is separate from `User`, managed by admins and shown on courses. Educators never sign in, so don't add educator-scoped permissions.
- The video library (libraries + videos) is one pool shared by all admins; nothing in it belongs to an educator.
- **The library mirrors Bunny Stream.** The admin Video Library is laid out like bunny.net: the one Bunny library from the env (`/admin/library`), then its collections (`/admin/library/[libraryId]`), then a collection's videos (`.../[collectionId]`). A collection is stored as a `Library` row (`Library.collectionId`; videos in no collection go to an "Uncategorized" one). The library and video list routes call `syncWithBunny()` (`src/server/bunny-sync.ts`, at most every 10s) to pull collections and videos made on the bunny.net dashboard. Creating, renaming and deleting a library, and uploading into one, go to Bunny first.
- **The library video is the source of truth for its settings.** Lessons keep a copy (`videoMeta`), refreshed by `withCurrentVideoSettings`/`refreshLessonsUsing` in `src/server/library.ts` whenever a course or video is saved. Chapters, captions and the thumbnail frame live on the Bunny video, so the video routes call Bunny first and only then update the row. A video used by a lesson can't be deleted (it would delete the Bunny file).
- **Course pages are `/course/<slug>`** (`Course.slug`, unique; `src/server/courseSlug.ts`). A draft's slug follows its title; once listed it stays fixed unless an admin types a new one in the editor's "Course URL" field (empty means automatic). `GET /api/courses/[id]` accepts an id or a slug, and the page permanently redirects old `/course/<id>` links to the slug. Link to course pages with `course.slug`; the player, checkout and admin routes keep using ids.
- **Courses are draft, coming soon or published** (`isPublished`, `isComingSoon`; publishing clears coming soon in `courseInput`). Coming-soon courses are listed (after published ones) and have a public page, but checkout refuses them, they need no lessons, and the serializer withholds even free previews until launch.
- **The course editor autosaves** (`CourseEditorView`, `CourseForm/courseDraft.ts`): every edit is copied to localStorage at once, and new or draft courses are also saved to the server as a draft 1.5s after typing stops (a new course's URL then becomes `/admin/courses/<id>`). Published and coming-soon courses are only kept locally, never autosaved live; reopening restores the edits, with a Discard option. `CourseForm`'s `onChange` must stay stable: it's reported from an effect.
- **The course page stays honest** (`CourseDetailsView`, `PurchaseCard`): "This course includes" is computed from the course itself, and there is no countdown or "limited time" copy. India's 2023 dark-pattern guidelines name false urgency, so don't add fake deadlines or list features (notes, quizzes, certificates) that don't exist. The same goes for the home page: the hero's feature chips (`SocialProof`) list only what exists, "How it works" plays short screen recordings of the real site (`PlatformFlow`, clips and posters in `public/assets/how-it-works`, played on screen only by `LoopVideo`; re-record them when those pages or the price change), and course cards say "New" rather than showing zero stars.
- **The home page's YouTube section** (`YouTubeSection`, `GET /api/youtube`, `src/server/youtube.ts`) shows the CATO Learning channel's latest full-length uploads (Shorts are skipped) and its exam playlists as tabs, laid out like YouTube's playlist view on a dark band, from the public feeds, with no API key. Video lengths and the playlist list are scraped from the channel's pages; titles are re-cased from capitals and the exam prefix is split off as `series`. When a video ends, the next one in the list starts (the embed's `enablejsapi` postMessage events). The server caches it for an hour and keeps the last good copy if YouTube fails. Subscriber and video counts are scraped from the channel page and left out when they can't be read. The player loads only on click (`youtube-nocookie.com`, allowed in the CSP's `frame-src`; thumbnails come from `i.ytimg.com` via `remotePatterns`).
- **Mock tests** (`features/tests`, `src/server/mockTests.ts`) are free for any signed-in user. A `MockTest` has `sections` (a JSON list of `{ id, title, marksPerQuestion, negativeMarks }`), and each `MockQuestion` points at one by `sectionId`. Admins edit them at `/admin/mock-tests/[id]`, by hand or by CSV import (columns `section, question, option_a..d, answer (A-D), explanation`; any bad row and nothing is imported).
  - **The server owns the clock.** A `TestAttempt` gets a `deadline` when it starts. Saves are refused after the deadline plus a 30s grace, and an expired attempt is graded on its next read (`ownAttempt`/`closeExpiredAttempts`), so there's no cron job.
  - **Answers stay hidden until submit.** An open attempt is sent through `toExamQuestion`, which has no `correctIndex` or explanation. Answers and explanations only come with the submitted attempt (`toReviewQuestion`).
  - **Scores are stored at submit**, so editing questions doesn't regrade old attempts.
  - **Ready-made tests ship as data migrations** (e.g. `20261110120000_add_ugc_net_economics_mock_test_1`), so `prisma migrate deploy` publishes them on every server. They have fixed ids and are inserted only if no test uses the slug yet. Admin edits after that are kept; the migration never runs again.
  - **Image-only questions:** a question can be an image of the question with its options (`text` and the option strings left empty), like NTA's papers; the exam then shows only the "○ 1 )…○ 4 )" answer row under it.
  - **Rank uses each student's first submitted attempt** (score desc, then time asc). The leaderboard shows names as "First L." only.
  - **Deleting a test with attempts** needs `DELETE ?force=1`. The admin confirms a warning naming how many attempts go with it, and the attempts are deleted in the same transaction; without `force` the route answers 409. Admins see who took a test, and how each attempt stands (in progress, submitted, or ended by the clock), at `/admin/mock-tests/[id]/attempts`. A section with questions is removed through `DELETE /api/mock-tests/[id]/sections/[sectionId]`. With `?moveTo=` its questions move to another section first; without it the section and its questions go to the Bin as one `mockSection` entry, whose restore puts them back at the same place. Saving the sections list (PATCH) still refuses to drop a section that has questions. A published test keeps at least one section, and publishing needs questions in every section.
  - **The exam screen copies the NTA mock test (nta.ac.in/Quiz) on purpose, measured from the real page.** A new attempt starts at the instructions page (`/test/instructions/[testId]`, `ExamInstructionsView`) and runs in `(learn)/test/[attemptId]` (`ExamView`).
    - **Answers count only once saved.** Like the real exam, a picked option is a draft until **Save & Next** or **Save & Mark for Review**. Any other way of moving on (the palette, Back/Next, Mark for Review & Next) drops it, and only saved answers are graded. A question counts as visited once you leave it. Don't "fix" either of these.
    - **Shared chrome and look:** both pages sit in `NtaFrame` (top bar, logo bar, grey band, navy footer) and use Roboto (`lib/ntaFont.ts`). Question text is set in Times. The colours are the `--nta-*` tokens in `tokens.css`, and `StatusChip` draws the five palette shapes in CSS.
    - **Contrast exception:** these screens deliberately keep NTA's Bootstrap 3 colours, so some white-on-green and white-on-orange text falls below 4.5:1. That's the one exception to the contrast rule below; don't reuse `--nta-*` outside these pages.
    - **Fonts:** `globals.css` sets the font on `*`, so the frame sets it on every element (`.frame *`).
  - Saved answers go to localStorage at once, reach the server about 0.8s later, and are sent with `keepalive` when the tab is hidden or closed. A failed save retries every 5s. When the clock runs out, the answers are saved at once but the submit waits a random 0–20s, so a whole room doesn't submit in the same second.
  - **Built for a room of students at once** (load-tested live on 2026-11-11: ~300–400 at once on the 1-core server). Hot data is cached in memory: the test with its questions (`cachedMockTest` in `src/server/mockTestCache.ts`, 10s), each student's first attempt for ranks (`firstAttempts`, updated by `noteSubmitted` on grading, 15s), who a session cookie belongs to (`src/server/sessionCache.ts`, 2 min, dropped on sign-out and by the one-device rule), and each attempt's owner, test and deadline (`knownAttempt`), so an answer save is one conditional UPDATE. Starting a test (`POST /api/me/attempts`) answers with the whole exam, like the attempt's GET, and `useStartAttempt` puts it in the query cache, so the exam screen opens without a second request; the countdown is timed from when that data arrived (`dataUpdatedAt`), not when the screen mounted. Any successful admin write clears them all (`route()` in guard.ts), so exam-path code should read tests through `cachedMockTest`, never mutate what it returns, and not add per-request queries. Request logs are written in batches once a second (`logs.ts`), and successful answer saves aren't logged. SQLite runs with a 32 MB cache, mmap and in-memory sorts (`db.ts` logs the settings at startup). Measured, the database is a small share of the work; most of each request's cost is Next.js, Auth.js and Prisma themselves.
  - **Public data is cached too** (`src/server/publicCache.ts`, 1 min): the rows behind the course list, a course page, testimonials, the published mock tests and the homepage numbers, so a shared link opened by hundreds of people costs about one query. Only rows are cached: signed playback links and who may watch are still worked out per request. Admins read fresh, and admin writes (and a student's rating) clear it.
  - JSX here has dropped the space after an inline tag or `{value}` when the following text wraps onto another line ("Nextto", "4attempt(s)"). Use `{' '}` or a template string there.
- **Lesson PDFs (notes, slides) live in the admin File Library and on Bunny Storage, never on our disk.**
  - **Library:** it deliberately mirrors the Video Library screen for screen (`features/files`, components named after their video twins): `/admin/files` shows the storage zone as one card (`GET /api/file-library` gives its name), `/admin/files/storage` its collections, and `/admin/files/storage/[collectionId]` one collection with a dropzone uploader (progress bars), a grid reordered by dragging (`LibraryFile.position`, `PUT /api/file-collections/[id]/order`) and a ⚙ settings drawer. Old `/admin/files/<collectionId>` links redirect. When the video library's screens change, change these to match. A `FileCollection` groups `LibraryFile` rows. A file's id is also its name in the storage zone (`lesson-documents/<id>.pdf`; `src/server/bunnyStorage.ts`, `BUNNY_STORAGE_*`). Collections exist only in our database, because Bunny Storage has no move, so files added on the bunny.net dashboard don't appear. Uploads (`POST /api/file-collections/[id]/files`, sent with `http.upload` for progress) must be real PDFs; slides are saved as PDF first. Deleting a collection takes its files to the Bin with it, refused while a lesson uses one.
  - **Lessons:** in the course editor the File pool works like the Video pool: drag a PDF onto a submodule (a new lesson with it attached) or onto a lesson (attach it), and a PDF used in the course empties out of the pool. The lesson's own picker (`FilePickerModal`) can still attach it to more lessons. A lesson keeps a copy, `attachments: [{ documentId, title, sizeBytes }]`, which `withCurrentFileSettings` refreshes on course save and `refreshLessonsUsingFile` on rename, like videos. A file used by a lesson can't be deleted.
  - **Viewing:** students open them from the player's "Notes & slides" in a new tab, `/read/[courseId]/[lessonId]/[documentId]` (`DocumentReaderView`, in `(learn)`), so the video keeps its place. That page shows `DocumentViewer` (pdf.js, loaded on first open), which admins' File Library previews also use as an overlay. It has no download or print button, blocks right-click, prints nothing, and shows the dark `Watermark` over the pages.
  - **Access:** the bytes come only from `GET /api/courses/[id]/lessons/[lessonId]/documents/[documentId]`, only for students enrolled in the course and admins, or from `/api/files/[id]/content` for admins. Unlike videos, a free-preview lesson's notes stay locked. Both refuse requests without the viewer's `x-lesson-document` header and anything that opens as a page (`Sec-Fetch-Dest`), and send `no-store`. No Bunny URL ever reaches a browser.
  - **Limits:** a determined student can still pull the bytes in DevTools or screenshot pages; the watermark makes a leak traceable.
- **The Bin** (`src/server/bin.ts`, `/admin/bin`, `features/bin`) keeps deleted content for 7 days (`BIN_DAYS`). It covers courses, mock tests (with their questions and attempts), test sections (with their questions), test questions, videos, video collections, PDFs, PDF collections, educators and testimonials. Students, admins, enrollments and payments are still deleted outright.
  - **How deleting works:** the route keeps its usual guards, then calls `binX()`, which saves a `BinItem.snapshot` of the row and everything that goes with it and deletes the rows. Live tables never hold deleted rows, so no query needs a filter. Routes return a `BinReceipt`, which `useUndoDelete` turns into an Undo toast; `CrudCollection` takes it through `onDeleted`.
  - **Restore** (`restorers`) re-creates the rows, or answers 409 with the reason: a slug clash, or a parent (educator, test, collection) that's gone.
  - **Bunny files** (videos, lesson PDFs) are only deleted on purge: after 7 days (`purgeBinSoon`, run after requests at most hourly, and on opening the Bin), or "Delete forever". Until then the library sync skips them (`binnedBunnyIds`) so they don't come back.
  - **New content types:** a new kind of content that admins delete needs a `binX` function, a restorer and a purge step here.
- Course rules on the server: publishing needs at least one lesson and a video for each (`courseInput` in schemas); a course with enrollments can't be deleted (unpublish it). Lesson ids are stable keys, never positions: progress is stored by lesson id.
- Payment status drives access: an admin setting a payment to paid enrolls the student, refunded removes the enrollment (`src/server/access.ts`).
- Images are uploaded, never linked: `POST /api/uploads` stores them in `UPLOAD_DIR` and `/api/uploads/[name]` serves them. Image fields only accept `/assets/…`, `/api/uploads/…` or Google photos, because next/image crashes on other hosts. Use `ImageField` (shared UI) with `useImageUpload` from `@/features/media`.
- Styling: CSS Modules plus the variables in `src/styles/tokens.css`. Use tokens, not hard-coded colors. Write mobile-first media queries with literal min-widths (640/768/1024/1280). There is no Tailwind.
- web.dev / Lighthouse rules the pages are held to (all at 100 for accessibility, best practices and SEO, CLS 0):
  - Never lazy-load the largest above-the-fold image: pass `priority` to `CourseCard` (first screen) and use `loading="eager" fetchPriority="high"`; give `next/image` a `sizes` (or the displayed `width`/`height`) so it doesn't serve the full-size file.
  - Animate only `transform`/`opacity` (never `width`/`top`/filters per frame), and stop motion under `prefers-reduced-motion` (see the end of `globals.css`).
  - Text needs 4.5:1 contrast: on white, `gray-500`/`blue-600` are the lightest allowed; `gray-400`/`blue-500` are not. Links inside text need an underline, not just colour.
  - Keep heading levels in order (`CourseCard` takes `headingLevel`), and give every table header cells (`.sr-only` if the design hides them).
  - Heavy client-only widgets (the TipTap editor) load with `next/dynamic` so they don't ride along on routes that only link to them.
- Class names: use `cx` from `@/shared/lib/cx`. Format prices and dates with `@/shared/lib/format`.
- Code style: single quotes, semicolons, 2-space indent, long lines (~140) are fine, `@/` path alias. Comments explain *why* in short `//` lines above the code. Match the density around you.
- `next.config.ts` `allowedDevOrigins` lists LAN IPs for testing on a phone. Add yours there if a device can't reach the dev server.

## Git

- Commit messages are imperative, sentence-case summaries with no prefix, e.g. "Add feature public APIs and enforce import boundaries".
- Don't commit `.env`, `src/generated/` or `.next/`.
