# Change requests

Two documents describe what the app does, and they play different roles:

- `docs/project-requirements.md` is the **frozen baseline**, the original intent. It is never edited after
  requirements gathering. Its sections are cited as `§n.n`.
- The functionality docs are the **living** description of what the app does *now*, and the source of truth for
  functional verification. `docs/functionality-of-app.md` is the index, and the behaviour details live in one file
  per area under `docs/functionality/`. Entries have stable area-prefixed IDs such as `AUTH-3`. They change only when
  a change request is **implemented**.

Every change to what the app does is recorded here, one file per request, named `YYYY-MM-DD-<slug>.md`.
Every chunk in the feature's task folder (`tasks/todo/<feature-name>/`) that implements part of the change request
lists it among its inputs, and the chunk that finishes it (the one named under *Implemented by*) ends with a
**docs-sync** step. That step updates three things together: the entries listed under *Affects* in their
area files, the matching rows in the `functionality-of-app.md` index, and its change log. It then sets this file's
status to `implemented`. A small change done without a task folder syncs the docs in the same session.

**Precedence**, when documents disagree:

1. Current behaviour: the functionality docs (index + area files).
2. Work on a feature whose CR is approved but not yet implemented: the CR wins over the doc for that feature.
3. Between change requests: the newest wins.
4. `project-requirements.md` is context and intent only. Anything a change request superseded is no longer binding.
5. If the functionality docs disagree with an *implemented* CR, the docs have a bug. Fix the docs.

## Template

```markdown
# CR — <short title>

Status: proposed | approved (<date>) | implemented (<date>, feature `<feature-name>`) | rejected (<date>)
<!-- "implemented" only once the functionality docs (area files + index) reflect this CR -->
Requested by: owner, <date>

## Request
What was asked, in the owner's words where possible.

## Affects

### Requirements baseline
The sections of `docs/project-requirements.md` (`§n.n`) this supersedes, and any earlier change requests it amends,
with one line each on how the behaviour now differs.

### Functionality entries
The entries in `docs/functionality/<area>.md` to add / change / remove, one line each. A new entry takes the next
free number in its area. A new area also gets a new file (from `_template.md`) and a unique prefix. This list is the
checklist for the docs-sync step.

- new area <PREFIX> — `docs/functionality/<area>.md`
- add <PREFIX>-<n> — …
- change <PREFIX>-<n> — …
- remove <PREFIX>-<n> — …

## Decisions (locked)
The choices made while scoping (defaults, limits, naming, what is explicitly out of scope).

## Contract
API routes / payload fields, URL keys, storage keys, constants — exactly as the code must implement them.

## Impact
API · client · design docs · tests · deployment notes.

## Implemented by
`tasks/todo/<feature-name>/<nn-name>.md`, the chunk that finishes this CR (or `tasks/done/...` once finished), the
commit(s), and the functionality docs synced (IDs …).
```
