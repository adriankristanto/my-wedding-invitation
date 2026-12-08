# 0001: Full-Stack TypeScript Monorepo Architecture

- **Status**: Accepted
- **Date**: 2026-12-05

## Context

I have an idea to build my wedding invitation as an interactive game with a rich client-side experience (accessible UI shell + isolated 2D game world) backed by a lightweight HTTP API (guest RSVP, guestbook/wishes, invitation state, and health/observability endpoints).

I want to make this as a learning and portfolio project, so the repository needs to:

1. Keep the frontend, backend, and shared types/contracts in sync so, e.g., API changes cannot silently break the client, instead failing at compile time with clear type errors.
2. Enforce one consistent quality bar (strict TypeScript, linting, formatting, unit/integration/E2E tests) via a single CI pipeline (as opposed to two: one for the frontend and one for the backend) from Day 1.
3. Stay simple enough to understand, onboard, and deploy via Docker Compose + Caddy.

## Decision

I will organise the repository as a single full-stack TypeScript monorepo using workspace packages:

```text
.
├── apps/
│   ├── web/          # React + Vite + Tailwind CSS frontend (UI shell + isolated game canvas)
│   └── api/          # Node.js + Express + PostgreSQL REST API
├── packages/
│   └── shared/       # Shared TypeScript domain types, API contracts, and validation schemas
├── docs/
│   └── adrs/          # Architecture Decision Records
└── .github/
    └── workflows/    # CI/CD pipelines
```

All packages will use TypeScript in strict mode (`strict: true`, `noUncheckedIndexedAccess: true`) and share root-level linting, formatting, and CI verification.

## Alternatives Considered

- **Separate frontend and backend repositories**: Splits related changes (e.g., adding a field to the RSVP payload) across two PRs, complicates E2E testing against a live API, and encourages duplicating types/contracts.
- **Full-stack meta-framework (Next.js / Remix)**: Great for SSR content sites, but couples routing, server runtime, and client rendering tightly. For a client-heavy game with a small REST API and explicit frontend/backend separation for learning and portfolio clarity, an explicit Vite SPA + Express API is cleaner and easier to reason about.
- **Different languages for frontend and backend (e.g., TypeScript frontend + Python/Go backend)**: Adds a second toolchain, runtime, type system, and CI matrix without solving a real problem for this workload.

## Consequences

### Positive

- **End-to-end type safety**: Request/response contracts and domain types live in `packages/shared`, catching API contract drift at compile time.
- **Atomic commits & PRs**: Monorepo architecture allows me to ship one complete feature per PR (schema + API + UI + tests).
- **Single CI & local workflow**: One command runs typechecking, linting, and tests across the entire stack.
- **Clear architectural boundaries**: `apps/web` never imports database or Express internals; `apps/api` never imports React or browser APIs.

### Trade-offs & Mitigations

- **Workspace configuration overhead**: TypeScript project references / workspace resolution takes careful initial setup. _Mitigation_: Keep the workspace graph shallow (only `apps/*` depend on `packages/shared`) and verify clean builds in Day-1 CI.
- **Single-language coupling**: Both tiers share Node/TS tooling versions. _Mitigation_: Pin the Node.js major version (`.nvmrc` / `engines`) and use identical versions in CI and Docker images.
