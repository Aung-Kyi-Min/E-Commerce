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
