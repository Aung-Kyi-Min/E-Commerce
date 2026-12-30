# Database

The initial schema targets PostgreSQL and is defined in
[`migrations/001_initial_schema.sql`](migrations/001_initial_schema.sql). It creates
the tables and relationships shown in `docs/diagrams/erd/ERD-Diagram.png`.

Apply migrations in filename order against an empty database with `psql`:

```sh
for migration in database/migrations/*.sql; do
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$migration"
done
```

The initial schema is a one-time migration. Apply later migrations once after
it has been installed.

## Sample data

For local API development, load `seeds/001_sample_data.sql` after the migrations:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seeds/001_sample_data.sql
```

It inserts related sample records into every table, including buyer, seller,
and admin accounts. All three use the sample password `test123` and a bcrypt
hash. Use these only in a local development database. Run the seed once on an
empty schema; it uses fixed IDs and is not intended to be applied repeatedly.

| Role | Email | Password |
| --- | --- | --- |
| Buyer | `ava.buyer@example.com` | `test123` |
| Seller | `sam.seller@example.com` | `test123` |
| Admin | `alex.admin@example.com` | `test123` |
