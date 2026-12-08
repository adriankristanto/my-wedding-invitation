# Architecture Decision Records (ADRs)

This directory captures the significant architectural decisions made while building my wedding invitation game.

I use lightweight [Michael Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) / [MADR-style](https://adr.github.io/madr/) records so future contributors (and reviewers) can understand **why** the system is shaped the way it is, not just what the code currently does.

## Index

| ID                                              | Title                                                     | Status   | Date       |
| ----------------------------------------------- | --------------------------------------------------------- | -------- | ---------- |
| [0001](./0001-fullstack-typescript-monorepo.md) | Full-Stack TypeScript Monorepo Architecture               | Accepted | 2026-12-05 |
| [0002](./0002-react-tailwind-semantic-a11y.md)  | React + Tailwind CSS + Semantic HTML & WCAG Accessibility | Accepted | 2026-12-06 |
| [0003](./0003-react-to-canvas-boundary.md)      | Strict React-to-Canvas Game World Boundary                | Accepted | 2026-12-06 |
| [0004](./0004-postgresql-persistence.md)        | PostgreSQL for Application Persistence                    | Accepted | 2026-12-06 |

## Lifecycle

- **Proposed**: Under discussion; not yet implemented.
- **Accepted**: Agreed upon and actively guiding implementation.
- **Superseded**: Replaced by a newer ADR (link to the superseding record; never delete historical ADRs).
- **Deprecated**: No longer relevant because the feature or constraint was removed.

## Template

Create new files as `NNNN-short-kebab-title.md` using this structure:

```markdown
# NNNN: <Decision Title>

- **Status**: Proposed | Accepted | Superseded by [NNNN](./NNNN-...)
- **Date**: YYYY-MM-DD

## Context

What problem, constraint, or quality attribute (a11y, maintainability, performance, deployment simplicity) forces a decision here?

## Decision

What are we doing? Be concrete and specific.

## Alternatives Considered

- **Alternative A**: Why it was not chosen.
- **Alternative B**: Why it was not chosen.

## Consequences

### Positive

- ...

### Trade-offs & Mitigations

- ...
```
