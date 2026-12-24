# Backend

Python API built with FastAPI. Python 3.10 or newer is recommended.

## Setup

From the `backend` directory, create and activate a virtual environment, then install the dependencies:

```sh
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Run the development server:

```sh
uvicorn src.main:app --reload
```

The API is available at `http://127.0.0.1:8000`; interactive API docs are at `/docs`.

## PostgreSQL connection

The SQLAlchemy engine and request session dependency are in `src/database.py`.
Set `DATABASE_URL` to your PostgreSQL connection string before starting the API:

```sh
$env:DATABASE_URL = "postgresql://YOUR_USER:YOUR_PASSWORD@localhost:5432/Paradise"
$env:JWT_SECRET = "use-a-long-random-secret-in-production"
```

If your PostgreSQL password contains `%`, URL-encode it as `%25` (for example,
`akm1234%` becomes `akm1234%25`).

The standard PostgreSQL URL works with both the API and `psql`; the API selects
the installed psycopg 3 driver automatically. The default points to a local
PostgreSQL server using the `postgres` user and password. Override it with your
actual credentials. If a password contains URL special characters, URL-encode
them in the connection string.

From the repository root, initialize the empty database with the schema:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/001_initial_schema.sql
```

Use `Depends(get_db)` from `src.database` in route handlers to receive a
request-scoped SQLAlchemy session.

## Marketplace catalog API

Apply `database/migrations/002_marketplace_catalog.sql` after the initial
schema to add category hierarchy, listing condition/discount metadata, and
seller-funded promotion support. Then apply
`database/migrations/003_product_detail_media.sql` for seller-managed product
features and gallery views. Apply
`database/migrations/004_product_reviews.sql` to enable review and feedback
queries.

- `GET /catalog/categories` — category tree rows and active-listing counts.
- `GET /catalog/products` — paginated listings. Supports `q`, `category`,
  `min_price`, `max_price`, `condition` (`new`, `like_new`, `good`, `fair`),
  `sort` (`featured`, `newest`, `price_asc`, `price_desc`, `popular`), `page`,
  and `page_size` (1–60). Returns `{items, page, page_size, total, pages}`.
- `GET /catalog/featured?limit=8` — popular listings for the home page.
- `GET /catalog/products/{product_id}` — active listing details.
- `GET /catalog/products/{product_id}/reviews?page=1&page_size=5` — newest published feedback, paginated with reviewer and optional photo.
- `GET /catalog/sellers?q=...` — approved seller shops and active listing counts.

Product detail responses include seller-managed `description`, `features`,
`condition`, and `image_urls`. Sellers should provide distinct front, side,
back, and close-up images (up to four); the storefront labels each view and
shows a clear empty state when a view has not been uploaded.

Only active, in-stock products from approved seller profiles are discoverable.
Promotion records are only shown as sponsored while active, within their date
window, and with budget remaining. A promotion never substitutes for seller
approval or listing availability; the API marks it with `sponsored: true` so
clients can label paid placement transparently.

## Authentication API

Start the API from this directory with `uvicorn src.main:app --reload`.

### Register

`POST /auth/register`

```json
{
  "full_name": "Aisha Rahman",
  "email": "aisha@example.com",
  "password": "StrongPass123!",
  "phone": "+65 8123 4567"
}
```

### Login

`POST /auth/login`

```json
{
  "email": "aisha@example.com",
  "password": "StrongPass123!"
}
```

Use the returned token as `Authorization: Bearer <access_token>` when calling
`GET /auth/me`.

PowerShell examples:

```powershell
$body = @{
  full_name = "Aisha Rahman"
  email = "aisha@example.com"
  password = "StrongPass123!"
  phone = "+65 8123 4567"
} | ConvertTo-Json

$registered = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/auth/register -ContentType "application/json" -Body $body

$loginBody = @{ email = "aisha@example.com"; password = "StrongPass123!" } | ConvertTo-Json
$loggedIn = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/auth/login -ContentType "application/json" -Body $loginBody
Invoke-RestMethod -Uri http://127.0.0.1:8000/auth/me -Headers @{ Authorization = "Bearer $($loggedIn.access_token)" }
```
