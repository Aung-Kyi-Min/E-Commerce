# Database

The initial schema targets PostgreSQL and is defined in
[`migrations/001_initial_schema.sql`](migrations/001_initial_schema.sql). It creates
the tables and relationships shown in `docs/diagrams/erd/ERD-Diagram.png`.

Run it against an empty database with `psql`:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/001_initial_schema.sql
```

This is a one-time initial migration. Apply future migrations in filename order
after the initial schema has been installed.
