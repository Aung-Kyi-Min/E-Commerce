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
export DATABASE_URL='postgresql://YOUR_USER:YOUR_PASSWORD@localhost:5432/Paradise'
```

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
