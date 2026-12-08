# Project requirements — <project name>

Status: draft
<!-- draft → frozen (<YYYY-MM-DD>) once §11 has no unanswered questions. After freezing, never edit this file:
every change goes through docs/change-request/ (see its README). -->
Owner: <name>

<!-- Conventions
- Headings carry their number (`## 4. Features`, `### 4.2 Orders`) and are cited elsewhere as `§4.2`. Never
  renumber once frozen.
- Keep every section. If one doesn't apply, replace its body with `N/A — <reason>` so § numbers stay stable.
- This file says *what* and *why*. Testable behaviour (acceptance criteria) lives in the functionality docs:
  each §4.n area becomes `docs/functionality/<area>.md` with the same prefix, indexed in `docs/functionality-of-app.md`.
- Replace every `<…>` placeholder and remove the guidance comments as sections are filled in. -->

## 1. Overview

### 1.1 Purpose
<!-- The problem this app solves and for whom, in a short paragraph. -->

### 1.2 Goals and success criteria
<!-- 3–5 measurable outcomes, e.g. "a customer can place an order in under 2 minutes". -->

### 1.3 Platforms
<!-- Web / mobile (iOS, Android) / API-only / combination. -->

## 2. Users and roles

<!-- One line per role: who they are and what they come to do. -->
- **<Role>** — <description>

### 2.1 Permissions
<!-- Role × capability. Use the capabilities that matter for access control. -->

| Capability | <Role> | <Role> |
| ---------- | ------ | ------ |
| <e.g. Create order> | ✓ | — |

## 3. Scope

### 3.1 In scope (first release)
<!-- The feature areas and capabilities that must ship. -->

### 3.2 Out of scope
<!-- Explicitly excluded, so nobody builds it by assumption. -->

### 3.3 Later
<!-- Wanted, but deferred to a future release. -->

## 4. Features

<!-- One subsection per area, repeated as 4.1, 4.2, … Each area maps 1:1 to docs/functionality/<area>.md,
where its testable entries (<PREFIX>-1, <PREFIX>-2, …) and acceptance criteria are written. -->

### 4.1 <Area name>
Prefix: <PREFIX> · Functionality: `docs/functionality/<area>.md`

<!-- Summary: what this area covers, in one or two sentences. -->

User stories:
- As a <role>, I want <capability> so that <benefit>.

Business rules:
- <rule, limit, calculation, or state transition, e.g. "An order can be cancelled only while pending">

Screens / entry points:
- <screen, page, or endpoint group where this happens>

## 5. Data model (conceptual)

<!-- The dba agent designs the schema from this. Conceptual only: no column types or indexes. -->

| Entity | Key fields | Relationships | Notes |
| ------ | ---------- | ------------- | ----- |
| <e.g. Order> | <number, status, total> | <belongs to Customer; has many OrderItems> | <soft delete?> |

### 5.1 Data retention and deletion
<!-- How long data is kept, what happens when a user or record is deleted. -->

### 5.2 Seed and reference data
<!-- Lookup lists, default admin account, demo data for local development. -->

## 6. Integrations and external services

<!-- Payments, email/SMS, storage, maps, auth providers, third-party APIs. N/A if none. -->

| Service | Purpose | Auth | Sandbox available? | If it fails |
| ------- | ------- | ---- | ------------------ | ----------- |
| <e.g. Stripe> | <card payments> | <API key> | <yes> | <order stays pending, user sees retry> |

## 7. Non-functional requirements

### 7.1 Security and authentication
<!-- Auth method (email/password, SSO, OAuth), session/token lifetime, password policy, how roles are enforced. -->

### 7.2 Privacy and compliance
<!-- Personal data held, legal requirements (GDPR, local data-privacy law), consent, audit trail. -->

### 7.3 Performance and scale
<!-- Expected users (total / concurrent), data volume, response-time targets. -->

### 7.4 Availability and backups
<!-- Uptime expectation, backup frequency, recovery needs. -->

### 7.5 Accessibility
<!-- Target standard, e.g. WCAG 2.2 AA. -->

### 7.6 Localisation
<!-- Languages, time zones, currency, date/number formats. -->

### 7.7 Supported browsers and devices
<!-- Browsers and versions, minimum screen size, OS versions for mobile. -->

### 7.8 Logging and monitoring
<!-- What must be logged or audited, error tracking, alerts. -->

## 8. Technology stack

<!-- Each item: the choice and a one-line reason. N/A where it doesn't apply. Each code layer names its
folder-structure doc, `docs/<stack>-folder-structure.md`. Create one if the chosen stack has none
(docs/angular-folder-structure.md and docs/fastify-folder-structure.md are examples). -->

### 8.1 Database
<!-- Engine (PostgreSQL, MySQL, SQLite, MongoDB…) and ORM / migration tool. N/A if no database. -->

### 8.2 Backend API
<!-- Language, framework, API style (REST / GraphQL), response envelope (e.g. the "Base Response" in
docs/fastify-folder-structure.md), folder-structure doc. N/A if no backend. -->

### 8.3 Frontend (web only)
<!-- Framework, helper libraries, UI component library, state management, charts, folder-structure doc. -->

### 8.4 Mobile (mobile only)
<!-- Framework (React Native / Expo, Flutter, native…), target OS versions, folder-structure doc. -->

### 8.5 Hosting, environments, and deployment
<!-- Where each part runs, environments (local / staging / production), CI/CD, secrets management. -->

## 9. UI mockups

<!-- The provided mockups, stored in docs/design-system/<name>/ and linked here.
Brand inputs (logo, colours, fonts, tone of voice) if they are not already in the mockups. -->

## 10. Constraints and assumptions

<!-- Timeline, budget, team size and skills, licence restrictions, and anything assumed to be true. -->

## 11. Open questions

<!-- Every row must have an answer before Status becomes frozen. Fold the answer into the section it affects. -->

| # | Question | Answer |
| - | -------- | ------ |
| 1 | <question> | <answer> |

## 12. Glossary

<!-- Domain terms and what they mean here, so code, docs, and agents use the same names. -->

| Term | Meaning |
| ---- | ------- |
| <term> | <meaning> |
