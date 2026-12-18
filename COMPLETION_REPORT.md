# CSC336 Task 1 + Task 2 Completion Report

**Status:** Core implementation is merged; complete acceptance remains **PARTIAL**. A follow-up update aligns the sign-in experience with the supplied reference and is pending review/deployment.

The checklist uses the requested meanings: **YES** = fully implemented and tested, **NO** = not implemented, **PARTIAL** = implemented but not fully tested or still awaiting configuration. Backend/database workflows could not be integration-tested against MongoDB in this run.

| Section | Status | Result |
|---|---|---|
| A. Task 1 Public Views | PARTIAL | Home, Events, Event Details, Sign In and Register routes/UI exist; live API behavior was not verified. |
| B. Task 1 Participant Views | PARTIAL | Dashboard, profile and Task 2 links exist; persistence/authorization were not integration-tested. |
| C. Task 1 Organizer Views | PARTIAL | Dashboard and owned-event management exist; ownership rules were not database-tested. |
| D. Task 1 Admin Views | PARTIAL | Dashboard, event management and Users view exist; account workflows were not database-tested. |
| E. Judge Role | PARTIAL | Separate judge authorization and identity view exist; access restrictions were not integration-tested. |
| F. Festival Configuration | PARTIAL | Pakistan-time boundaries, minute precision, locking and clock rules have unit coverage; MongoDB persistence was not tested. |
| G. Event Creation and Editing | PARTIAL | Draft, validation, ownership and post-opening edit restrictions are implemented; API/database behavior was not tested. |
| H. Publication Constraints | PARTIAL | Workshop overlap validation and boundary behavior have unit tests; concurrent MongoDB publication was not tested. |
| I. Search and Catalog | PARTIAL | Combined filters, sorting, pagination, literal search and deadline ordering are implemented; API behavior was not tested. |
| J. Navigation and Access | PARTIAL | Protected routes and sign-out exist, with role-based post-login routing. The Vercel SPA fallback is in the merged source, but live deep links still return 404. |
| K. Task 2 Registration | PARTIAL | Individual workshop and team-entry service logic, capacity and allowance checks are implemented; database transactions were not tested. |
| L. Team Management | PARTIAL | Team creation, roster lock, membership, captain transfer and withdrawal unlock logic are implemented; not integration-tested. |
| M. Invitations | PARTIAL | Invitation issue, response, revocation, expiry and history are implemented; not integration-tested. |
| N. Waiting Lists | PARTIAL | Division and submission ordering, blocked claims and expiry logic are implemented; persistence was not tested. |
| O. Automatic Promotion | PARTIAL | Vacancy settlement and cross-event priority rules are implemented; concurrent promotion was not database-tested. |
| P. Withdrawals | PARTIAL | Participant/captain and event-manager withdrawal with required reasons is implemented; not integration-tested. |
| Q. Notifications | PARTIAL | Dated notices and read-state APIs/UI are implemented; recipient persistence was not tested. |
| R. Registration History | PARTIAL | Status, roster, timestamps and legacy-history handling are implemented; migration was not run. |
| S. Festival Clock and Expiry | PARTIAL | Server-side boundary processing is transactional in code; no transaction-capable MongoDB was exercised. |
| T. Database | PARTIAL | Models, seed script and legacy-index migration exist; neither script was executed against a database. |
| U. Security | PARTIAL | Backend role guards, normalized unique emails, input validation, password hashing and production CORS checks exist; no security review or live authorization test was run. |
| V. Testing | PARTIAL | 13 backend unit tests, backend JavaScript syntax checks, frontend production build and diff checks pass; API/database acceptance tests remain. The reference-style sign-in route renders locally. |
| W. Mobile Responsiveness | PARTIAL | Responsive navigation/styles are present; full mobile acceptance remains outstanding. |
| X. Deployment | PARTIAL | Vercel and Render are reachable. The live homepage responds, but `/login` and `/admin/dashboard` return 404; Render `/api/home` reports that no festival is configured. |
| Y. GitHub Main Branch | PARTIAL | Core feature PR #1 has merged to `main`. The configured repository is public, not the required private repository; the reference-style UI follow-up is pending. |

## Seed-state decision and remaining conflict

Following the requested choices, the seed uses a clock exactly seven days before day one and requires event windows to open on or after day one. Consequently, its seven published events are upcoming at the seeded clock. The requirements to have an open workshop, an open competition, and open/closed event states cannot be satisfied at that pre-festival clock while keeping windows on the first festival day. The seed state is therefore intentionally **PARTIAL** against the full Task 1 demonstration-data checklist.

## Files created

- `backend/SEEDING.md`
- `backend/controller/registrationControllerV2.js`
- `backend/models/Invitation.js`
- `backend/models/Notification.js`
- `backend/models/Team.js`
- `backend/scripts/migrateTask2Schema.js`
- `backend/scripts/seed.js`
- `backend/services/registrationService.js`
- `backend/test/eventRules.test.js`
- `backend/test/festivalRules.test.js`
- `backend/test/inputValidation.test.js`
- `backend/test/registrationRules.test.js`
- `backend/utils/eventRules.js`
- `backend/utils/festivalRules.js`
- `backend/utils/registrationRules.js`
- `backend/utils/search.js`
- `backend/utils/validation.js`
- `frontend/.env.example`
- `frontend/vercel.json`

## Files modified or replaced

- `backend/.env.example`
- `backend/controller/dashboardController.js`
- `backend/controller/eventController.js`
- `backend/controller/festivalController.js`
- `backend/controller/judgeController.js`
- `backend/controller/registrationController.js` (replaced by `registrationControllerV2.js`)
- `backend/controller/userController.js`
- `backend/middleware/authcontroller.js`
- `backend/models/Registration.js`
- `backend/models/event.js`
- `backend/models/users.js`
- `backend/package.json`
- `backend/routes/eventRoutes.js`
- `backend/routes/registrationRoutes.js`
- `backend/server.js`
- `frontend/src/App.jsx`
- `frontend/src/api.js`
- `frontend/src/styles.css`
- `frontend/index.html`

## Database collections

Mongoose collections used by the application: `users`, `events`, `festivals`, `registrations`, `teams`, `invitations`, and `notifications`. Team rosters are stored in `teams`; entry member/division snapshots and statuses are stored in `registrations`.

The Task 2 migration must be run before using existing registration data with the new schema. It backfills snapshots, preserves old single-participant competition registrations as inactive `legacy` history, checks active event/member duplicates, removes the obsolete participant/event unique index, and creates current registration indexes. The application requires MongoDB transactions (a replica set, such as Atlas).

## API routes

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`
- **Home:** `GET /api/home`
- **Users:** `GET /api/users`, `POST /api/users/create`, `GET /api/users/profile`, `PUT /api/users/profile`
- **Festival:** `GET /api/festival`, `POST /api/festival/configure`, `PUT /api/festival/advance-clock`
- **Events:** `GET /api/events`, `GET /api/events/code/:code`, `POST /api/events`, `GET /api/events/my-events`, `GET /api/events/admin/all`, `PUT /api/events/:id`, `PUT /api/events/:id/publish`, `PUT /api/events/:id/unpublish`
- **Dashboards:** `GET /api/dashboard/participant`, `GET /api/dashboard/organizer`, `GET /api/dashboard/admin`
- **Registrations/teams:** `POST /api/registrations`, `GET /api/registrations/my-registrations`, `GET /api/registrations/events/:eventId/status`, `POST /api/registrations/teams`, `GET /api/registrations/teams`, `POST /api/registrations/teams/:teamId/invitations`, `PUT /api/registrations/teams/:teamId/:action`, `PUT /api/registrations/:entryId/withdraw`
- **Invitations:** `GET /api/registrations/invitations`, `PUT /api/registrations/invitations/:invitationId/accept`, `PUT /api/registrations/invitations/:invitationId/decline`, `PUT /api/registrations/invitations/:invitationId/revoke`
- **Organizer inspection:** `GET /api/registrations/organizer/events/:eventId/claims`
- **Notifications:** `GET /api/registrations/notifications`, `PUT /api/registrations/notifications/read-all`, `PUT /api/registrations/notifications/:notificationId/read`
- **Judge:** `GET /api/judge/identity`

## Roles

`participant`, `organizer`, `admin`, and `judge`.

## Test results

- `cd backend && npm test`: **13 passed, 0 failed**
- Backend JavaScript `node --check`: **passed**
- `cd frontend && npm run build`: **passed** (React Router emitted two `use client` bundling warnings)
- `git diff --check`: **passed**
- Live checks: Vercel root **200**, `/login` **404**, `/admin/dashboard` **404**; Render API root **200**, CORS preflight **204**, and `/api/home` **404** because no festival is configured. The reference-style login page renders locally.
- MongoDB-backed tests, seed execution, full browser/mobile acceptance, and deployed workflow tests: **not run**

## Remaining problems and delivery metadata

- Seed data does not include open or closed events at the selected pre-festival clock.
- MongoDB migration and transaction behavior need verification on a replica-set database.
- Live frontend: `https://web-project-coq3.vercel.app/`
- Live backend: `https://web-project-1-3glz.onrender.com/`
- The live database has no configured festival; configure it on the backend before festival data can appear. The Vercel deep-link rewrite is merged, but production still returns 404, so verify the Vercel project Root Directory is `frontend` and redeploy from `main`.
- Configured repository: `https://github.com/merubfatimamano-spec/web-project` (**public**, not private).
- Pull request: `https://github.com/merubfatimamano-spec/web-project/pull/1` (**open**, targeting `main`).
- Current branch: `fix/backend-port-5001`; latest implementation commit: `3c673fb`.
- The PR has no reported CI checks yet; it has not been merged.
