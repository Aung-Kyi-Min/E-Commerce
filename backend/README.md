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
../.venv/bin/python -m uvicorn src.main:app --reload
```

The API is available at `http://127.0.0.1:8000`; interactive API docs are at `/docs`.

## PostgreSQL connection

The SQLAlchemy engine and request session dependency are in `src/database.py`.
Copy `.env.example` to `.env` and set your local PostgreSQL credentials there:

```sh
cp .env.example .env
# Edit .env and replace YOUR_PASSWORD with the password for your local postgres user.
$env:DATABASE_URL = "postgresql://YOUR_USER:YOUR_PASSWORD@localhost:5433/Paradise"
$env:JWT_SECRET = "use-a-long-random-secret-in-production"
```

The API loads `backend/.env` automatically when it starts. You can also set
`DATABASE_URL` in your shell instead; an environment variable takes precedence.
The default connection string is only a fallback for local setups that use
`postgres` as both the username and password. The local default port is `5433`.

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

Apply later migrations in order as well. Phone OTP support requires:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/002_phone_otp.sql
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

Start the API from this directory with `../.venv/bin/python -m uvicorn src.main:app --reload`.

### Customer signup

`POST /auth/signup`

```json
{
  "full_name": "Aisha Rahman",
  "email": "aisha@example.com",
  "password": "StrongPass123!"
}
```

### Customer sign in

`POST /auth/signin`

```json
{
  "email_or_phone": "+65 8123 4567",
  "password": "StrongPass123!"
}
```

Email sign in uses the registered email address and password. Phone sign in uses
the SMS OTP endpoints below. Use the returned token as
`Authorization: Bearer <access_token>` when calling `GET /auth/me`.
The original `/auth/login` and `/auth/register` paths remain available as aliases.

### Customer order history

`GET /orders/my` returns the signed-in customer's orders and item details. Send
the bearer token from signup, signin, or phone OTP verification in the
`Authorization` header.

Phone signup and phone signin use these endpoints:

- `POST /auth/phone/send-otp` with `purpose` set to `signup` or `signin` and an E.164 phone such as `+60123456789`. Signup also sends `full_name`, `email`, and `password`.
- `POST /auth/phone/verify-otp` with the same purpose, phone, and six-digit code. Signup verification also sends `full_name`, `email`, and `password`.

For signup, send `full_name`, `email`, and `password` with the send-code request too. Local development uses `SMS_PROVIDER=console` and prints the six-digit code in the backend terminal. For real SMS delivery, set `SMS_PROVIDER=sns`, configure AWS credentials through the AWS SDK credential chain, and set `AWS_REGION` (or `AWS_DEFAULT_REGION`). The code expires after five minutes and can be resent after 30 seconds.

For local development without an SMS provider, set `SMS_PROVIDER=console` before starting the API. The code is printed in the backend terminal and can be entered in the UI. This mode does not send a real SMS. Use `SMS_PROVIDER=sns` (the default) with AWS credentials and a region for real delivery.

## Seller product API

Seller product routes require a bearer token from `POST /auth/login` and an
approved seller profile. The seeded seller account is
`sam.seller@example.com` with password `test123`. Product reads and writes are
scoped to the seller profile belonging to the authenticated user. Open
`http://127.0.0.1:8000/docs` to try the endpoints interactively; use the
**Authorize** button with the access token (without adding `Bearer `).

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/seller/products` | List this seller's products; supports `status`, `search`, `limit`, and `offset` |
| `GET` | `/seller/products/{product_id}` | Read one of this seller's products |
| `POST` | `/seller/products` | Create a product |
| `PUT` | `/seller/products/{product_id}` | Replace a product's editable fields |
| `DELETE` | `/seller/products/{product_id}` | Delete a product (returns `204`; referenced products return `409`) |

Product request body for both create and update:

```json
{
  "product_name": "Handmade ceramic mug",
  "description": "A glazed stoneware mug, made in small batches.",
  "price": 28.50,
  "stock_quantity": 12,
  "status": "active",
  "categories": ["Home and Living", "Kitchen"]
}
```

`status` accepts `active`, `draft`, or `archived`. `categories` is optional and
defaults to an empty list. Category names are created when needed and attached
to the product. Price must be nonnegative with at most two decimal places, and
stock must be a nonnegative integer. Update requests replace the full editable
product body, including its category list. Product names must be unique within
one seller's catalog, ignoring letter case. Creating or renaming a product to
a name that seller already uses returns `409 Conflict`; another seller may
use the same name.

### Test with PowerShell

Run these commands after starting the API and loading the sample database seed:

```powershell
$loginBody = @{ email = "sam.seller@example.com"; password = "test123" } | ConvertTo-Json
$login = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/auth/login -ContentType "application/json" -Body $loginBody
$headers = @{ Authorization = "Bearer $($login.access_token)" }

# List, optionally filter: ?status=active&search=mug&limit=20&offset=0
Invoke-RestMethod -Uri http://127.0.0.1:8000/seller/products -Headers $headers

# Create
$productBody = @{
  product_name = "Handmade ceramic mug"
  description = "A glazed stoneware mug, made in small batches."
  price = 28.50
  stock_quantity = 12
  status = "active"
  categories = @("Home and Living", "Kitchen")
} | ConvertTo-Json
$created = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/seller/products -Headers $headers -ContentType "application/json" -Body $productBody
$productId = $created.product_id

# Read one
Invoke-RestMethod -Uri "http://127.0.0.1:8000/seller/products/$productId" -Headers $headers

# Update (PUT replaces all editable fields)
$updateBody = @{
  product_name = "Handmade ceramic mug - sea green"
  description = "Sea green glazed stoneware mug."
  price = 30.00
  stock_quantity = 10
  status = "active"
  categories = @("Home and Living", "Kitchen")
} | ConvertTo-Json
Invoke-RestMethod -Method Put -Uri "http://127.0.0.1:8000/seller/products/$productId" -Headers $headers -ContentType "application/json" -Body $updateBody

# Delete (204 No Content)
Invoke-WebRequest -Method Delete -Uri "http://127.0.0.1:8000/seller/products/$productId" -Headers $headers
```

Unauthenticated requests return `401`; users without an approved seller profile
receive `403`. A product owned by another seller is returned as `404`, so the
API does not expose whether another seller's product ID exists.

PowerShell examples:

```powershell
$body = @{
  full_name = "Aisha Rahman"
  email = "aisha@example.com"
  password = "StrongPass123!"
} | ConvertTo-Json

$registered = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/auth/signup -ContentType "application/json" -Body $body

$loginBody = @{ email_or_phone = "aisha@example.com"; password = "StrongPass123!" } | ConvertTo-Json
$loggedIn = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/auth/signin -ContentType "application/json" -Body $loginBody
Invoke-RestMethod -Uri http://127.0.0.1:8000/auth/me -Headers @{ Authorization = "Bearer $($loggedIn.access_token)" }
```
