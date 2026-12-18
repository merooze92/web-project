# Seed and Task 2 migration

The seed and migration commands read only process environment variables; they do not load `.env`.

## Seed data

Run this only against an isolated development or grading database. The script upserts five accounts and seven published events, then configures the clock exactly seven days before the first festival day. This honors the chosen pre-festival seed state; no event is open at that clock time.

Set `MONGO_URI`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ORGANIZER_ONE_EMAIL`, `SEED_ORGANIZER_ONE_PASSWORD`, `SEED_ORGANIZER_TWO_EMAIL`, `SEED_ORGANIZER_TWO_PASSWORD`, `SEED_JUDGE_EMAIL`, `SEED_JUDGE_PASSWORD`, `SEED_PARTICIPANT_EMAIL`, and `SEED_PARTICIPANT_PASSWORD` in the shell. Optionally set `SEED_PARTICIPANT_UNIVERSITY` and `SEED_FIRST_DATE` (`YYYY-MM-DD`). Confirm the target database by setting `SEED_CONFIRM` to `I understand this updates the target database`.

From `backend/`, run:

```sh
npm run seed
```

The command does not create registrations or teams. Passwords are supplied at runtime and hashed through the User model.

## Existing registration data

Before deploying the Task 2 schema to a database with existing registrations, set `MONGO_URI` in the shell and run:

```sh
npm run migrate:task2
```

The migration backfills participant and division snapshots, preserves old single-participant competition registrations as `legacy` history (they do not occupy capacity or allowance), removes the obsolete participant/event unique index, checks for active duplicate event/member pairs, and creates the current registration indexes. Resolve reported duplicate pairs before rerunning.

Task 2 concurrency guarantees require MongoDB transactions, so use a replica-set deployment (including MongoDB Atlas) for application workflows.
