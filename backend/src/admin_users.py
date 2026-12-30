"""Database-backed user management for administrators."""

from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import UserResponse, get_current_admin, password_hash
from .database import get_db


router = APIRouter(prefix="/api/admin/users", tags=["Admin users"])
UserRole = Literal["customer", "seller", "admin"]
AccountStatus = Literal["active", "inactive"]


class UserPayload(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    email: EmailStr
    role: UserRole = "customer"
    status: AccountStatus = "active"
    password: str | None = Field(default=None, min_length=8, max_length=128)


class UserUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=255)
    email: EmailStr | None = None
    role: UserRole | None = None
    status: AccountStatus | None = None
    password: str | None = Field(default=None, min_length=8, max_length=128)


class AdminUser(BaseModel):
    id: int
    name: str
    email: EmailStr
    role: UserRole
    status: AccountStatus
    created_at: datetime


def _user_select(where: str) -> str:
    return f"""
        SELECT u.user_id AS id,
               u.full_name AS name,
               u.email,
               CASE COALESCE((
                   SELECT r.role_name
                   FROM user_roles AS ur
                   JOIN roles AS r ON r.role_id = ur.role_id
                   WHERE ur.user_id = u.user_id
                   ORDER BY CASE r.role_name WHEN 'admin' THEN 1 WHEN 'seller' THEN 2 ELSE 3 END
                   LIMIT 1
               ), 'buyer')
                   WHEN 'buyer' THEN 'customer'
                   ELSE COALESCE((
                       SELECT r.role_name
                       FROM user_roles AS ur
                       JOIN roles AS r ON r.role_id = ur.role_id
                       WHERE ur.user_id = u.user_id
                       ORDER BY CASE r.role_name WHEN 'admin' THEN 1 WHEN 'seller' THEN 2 ELSE 3 END
                       LIMIT 1
                   ), 'customer')
               END AS role,
               u.status,
               u.created_at
        FROM users AS u
        WHERE {where}
    """


def _get_user(db: Session, user_id: int) -> AdminUser:
    row = db.execute(text(_user_select("u.user_id = :user_id")), {"user_id": user_id}).mappings().one_or_none()
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    return AdminUser(**dict(row))


def _role_id(db: Session, role: UserRole) -> int:
    database_role = "buyer" if role == "customer" else role
    role_id = db.execute(text("SELECT role_id FROM roles WHERE role_name = :role"), {"role": database_role}).scalar_one_or_none()
    if role_id is None:
        raise HTTPException(status_code=500, detail=f"Database role '{database_role}' is missing")
    return role_id


@router.get("", response_model=list[AdminUser])
def list_admin_users(
    search: str | None = Query(default=None, min_length=1, max_length=255),
    role: UserRole | None = None,
    status_filter: AccountStatus | None = Query(default=None, alias="status"),
    current_admin: UserResponse = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> list[AdminUser]:
    del current_admin
    filters = ["TRUE"]
    params: dict[str, object] = {}
    if search:
        filters.append("(u.full_name ILIKE :search_pattern OR u.email ILIKE :search_pattern)")
        params["search_pattern"] = f"%{search}%"
    if role:
        database_role = "buyer" if role == "customer" else role
        filters.append("EXISTS (SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.role_id = ur2.role_id WHERE ur2.user_id = u.user_id AND r2.role_name = :role)")
        params["role"] = database_role
    if status_filter:
        filters.append("u.status = :status")
        params["status"] = status_filter
    rows = db.execute(text(_user_select(" AND ".join(filters)) + " ORDER BY u.created_at DESC, u.user_id DESC"), params).mappings().all()
    return [AdminUser(**dict(row)) for row in rows]


@router.get("/{user_id}", response_model=AdminUser)
def read_admin_user(
    user_id: int,
    current_admin: UserResponse = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminUser:
    del current_admin
    return _get_user(db, user_id)


@router.post("", response_model=AdminUser, status_code=status.HTTP_201_CREATED)
def create_admin_user(
    payload: UserPayload,
    current_admin: UserResponse = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminUser:
    del current_admin
    if not payload.password:
        raise HTTPException(status_code=422, detail="A password is required when creating a user")
    try:
        user_id = db.execute(
            text("""
                INSERT INTO users (full_name, email, password_hash, status)
                VALUES (:name, :email, :password_hash, :status)
                RETURNING user_id
            """),
            {"name": payload.name.strip(), "email": str(payload.email).lower(), "password_hash": password_hash.hash(payload.password), "status": payload.status},
        ).scalar_one()
        db.execute(text("INSERT INTO user_roles (user_id, role_id) VALUES (:user_id, :role_id)"), {"user_id": user_id, "role_id": _role_id(db, payload.role)})
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Email is already in use")
    return _get_user(db, user_id)


@router.put("/{user_id}", response_model=AdminUser)
def update_admin_user(
    user_id: int,
    payload: UserUpdate,
    current_admin: UserResponse = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminUser:
    del current_admin
    existing = _get_user(db, user_id)
    updates = payload.model_dump(exclude_unset=True)
    fields: list[str] = []
    params: dict[str, object] = {"user_id": user_id}
    if "name" in updates:
        fields.append("full_name = :name")
        params["name"] = str(updates["name"]).strip()
    if "email" in updates:
        fields.append("email = :email")
        params["email"] = str(updates["email"]).lower()
    if "status" in updates:
        fields.append("status = :status")
        params["status"] = updates["status"]
    if "password" in updates and updates["password"]:
        fields.append("password_hash = :password_hash")
        params["password_hash"] = password_hash.hash(updates["password"])
    try:
        if fields:
            db.execute(text(f"UPDATE users SET {', '.join(fields)} WHERE user_id = :user_id"), params)
        if "role" in updates and updates["role"]:
            db.execute(text("DELETE FROM user_roles WHERE user_id = :user_id"), {"user_id": user_id})
            db.execute(text("INSERT INTO user_roles (user_id, role_id) VALUES (:user_id, :role_id)"), {"user_id": user_id, "role_id": _role_id(db, updates["role"])})
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Email is already in use")
    return _get_user(db, user_id)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_admin_user(
    user_id: int,
    current_admin: UserResponse = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Response:
    if user_id == current_admin.user_id:
        raise HTTPException(status_code=400, detail="You cannot delete your own admin account")
    _get_user(db, user_id)
    try:
        db.execute(text("DELETE FROM users WHERE user_id = :user_id"), {"user_id": user_id})
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="User cannot be deleted because related records exist")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
