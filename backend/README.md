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

Apply later migrations in order as well. Phone OTP support requires:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/002_phone_otp.sql
```

Use `Depends(get_db)` from `src.database` in route handlers to receive a
request-scoped SQLAlchemy session.

## Authentication API

Start the API from this directory with `uvicorn src.main:app --reload`.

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

For signup, send `full_name`, `email`, and `password` with the send-code request too. AWS SNS sends the SMS. Configure AWS credentials through the AWS SDK credential chain and set `AWS_REGION` (or `AWS_DEFAULT_REGION`). The code expires after five minutes and can be resent after 30 seconds.

For local development without an SMS provider, set `SMS_PROVIDER=console` before starting the API. The code is printed in the backend terminal and can be entered in the UI. This mode does not send a real SMS. Use `SMS_PROVIDER=sns` (the default) with AWS credentials and a region for real delivery.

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
