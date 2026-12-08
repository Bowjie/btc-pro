# Functionality of the app: index

> **Living document.** This is the source of truth for functional verification and describes what the app does *now*.
> This file is only the **index**. The behaviour details live in one file per area under `docs/functionality/`.
> It is written during requirements gathering, alongside the frozen `docs/project-requirements.md`. After that it
> changes only when a change request is implemented (see `docs/change-request/README.md`).

## How to read

Find the area or behaviour ID in the tables below, then open **only** the area file you need. There is no need to
read every area file.

## Conventions

- **One file per area**: `docs/functionality/<area>.md` (kebab-case), started from `docs/functionality/_template.md`.
  Each area matches a `§4.n` feature area of `project-requirements.md` and uses the same prefix, unless a change
  request introduced it.
- **IDs**: each area owns a unique uppercase prefix of 2–8 letters, and its entries are `<PREFIX>-<n>` (`AUTH-1`,
  `AUTH-2`, `ORDERS-1`, …), numbered within the area. A new entry takes the next free number in its file. IDs and
  prefixes are **never renumbered or reused**, even if an area is renamed.
- Each entry cites where it came from: `Source: §n.n` (a section of `project-requirements.md`) or `Source: CR <file>`.
- **Changed** behaviour: edit the entry in place and add `Changed by: CR <file>` under its `Source` line.
- **Removed** behaviour: keep the heading and replace the body with `Removed by CR <file>`. Here in the index, the row
  stays and its status becomes `removed`.
- New scope gets a new area and prefix. If entries ever move to another file, they keep their IDs and the Areas
  table records the new file.
- `Acceptance` lines must be observable and checkable, because they are what QA verifies against the running app.
- **Sync rule**: every docs-sync updates three things together: the area file(s), the matching rows in this index,
  and the change log. This index lists exactly the IDs the area files contain, no more and no less.

## Areas

| Area | Prefix | File | Scope |
| ---- | ------ | ---- | ----- |
| <!-- e.g. Authentication --> | <!-- AUTH --> | <!-- [auth.md](functionality/auth.md) --> | <!-- sign-in, sign-out, password reset --> |

## Entries

<!-- One block per area, in the same order as the Areas table:

### Authentication (`functionality/auth.md`)

| ID | Behaviour | Status |
| -- | --------- | ------ |
| AUTH-1 | Sign in with email | active |
| AUTH-2 | Reset password | removed |
-->

## Change log

| Date | Change request | IDs added / changed / removed |
| ---- | -------------- | ----------------------------- |
