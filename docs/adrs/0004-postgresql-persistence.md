# 0004: PostgreSQL for Application Persistence

- **Status**: Accepted
- **Date**: 2026-12-06

## Context

The application needs to persist guest RSVPs, wishes, and invitation state. The data will be structured and relational, e.g., each RSVP is associated with a guest.

It is possible that multiple guests will, e.g., RSVP, at the same time, so the persistence layer must support concurrent writes and reads while maintaining data integrity.

My other goal is to learn industry-standard relational database workflows.

## Decision

I decided to use PostgreSQL as the persistence layer for the application. PostgreSQL is a widely-used, open-source relational database that supports ACID transactions, concurrent access, and a rich set of features for data integrity and querying.

It will be run as a separate Docker container using persistent Docker volume, managed by Docker Compose + parameterised query to avoid SQL injection and use connection pooling to improve performance.

Versioned migrations will also be used to manage schema changes over time.

I'll also use a dedicated test database/container in CI, and schedule simple `pg_dump` backups in production.

## Alternatives Considered

- **Use JSON to persist data**: No Atomicity-Consistency-Isolation-Durability (ACID) transactions; not ideal for concurrent writes.
- **Use NoSQL**: Could work, but the data is relational and structured, so a relational database is a better fit.
- **Use SQLite**: for the scale of a wedding invitation game, SQLite is sufficient, but it doesn't support concurrent writes well, and I want to learn PostgreSQL for future projects (industry-standard workflows).
- **Use vendor-managed database (e.g., Supabase, AWS RDS)**: Adds vendor lock-in, which is not great. I also want to learn how to manage a database myself.

## Consequences

### Positive

- It satisfies my requirements and goals: ACID transactions, concurrent access, and learning industry-standard relational database workflows.

### Trade-offs & Mitigations

- Extra container and configuration overhead: PostgreSQL requires a separate container and configuration, which adds complexity to the development and deployment process. _Mitigation_: Use Docker Compose to manage the PostgreSQL container and its configuration, and provide clear documentation for setup and usage.
