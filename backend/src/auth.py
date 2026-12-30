"""Registration and login endpoints."""

import os
import re
import hmac
import logging
import secrets
from datetime import datetime, timedelta, timezone
from typing import Literal

import boto3
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator
from pwdlib import PasswordHash
from pwdlib.hashers.bcrypt import BcryptHasher
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .database import get_db


router = APIRouter(prefix="/auth", tags=["Authentication"])
logger = logging.getLogger(__name__)
# New passwords use the recommended Argon2 hasher; keep bcrypt enabled to
# authenticate accounts created by the SQL sample seed and older deployments.
password_hash = PasswordHash([*PasswordHash.recommended().hashers, BcryptHasher()])
bearer_scheme = HTTPBearer(auto_error=False)
JWT_SECRET = os.getenv("JWT_SECRET", "change-this-development-secret")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_MINUTES = int(os.getenv("ACCESS_TOKEN_MINUTES", "60"))
OTP_SECRET = os.getenv("OTP_SECRET", JWT_SECRET)
OTP_TTL_MINUTES = 5
OTP_RESEND_SECONDS = 30
OTP_MAX_ATTEMPTS = 5


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=255)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    phone: str | None = Field(default=None, max_length=50)


class LoginRequest(BaseModel):
    email_or_phone: str | None = Field(default=None, min_length=1, max_length=320)
    # Keep accepting the original request shape for existing API clients.
    email: EmailStr | None = None
    password: str = Field(min_length=1, max_length=128)

    @model_validator(mode="after")
    def require_login_identifier(self) -> "LoginRequest":
        if not self.email_or_phone and not self.email:
            raise ValueError("Enter your email address or phone number")
        return self

    @property
    def identifier(self) -> str:
        return (self.email_or_phone or str(self.email)).strip()


class SendPhoneOtpRequest(BaseModel):
    phone: str = Field(min_length=8, max_length=20)
    purpose: Literal["signup", "signin"]
    full_name: str | None = Field(default=None, min_length=2, max_length=255)
    email: EmailStr | None = None
    password: str | None = Field(default=None, min_length=8, max_length=128)


class VerifyPhoneOtpRequest(SendPhoneOtpRequest):
    code: str = Field(pattern=r"^\d{6}$")


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: int
    full_name: str
    email: EmailStr
    phone: str | None
    status: str
    role: str = "buyer"
    role: str = "buyer"


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


def _create_access_token(user_id: int, email: str) -> str:
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_MINUTES)
    payload = {"sub": str(user_id), "email": email, "exp": expires_at}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def _normalize_phone(phone: str) -> str:
    phone = phone.strip()
    if not re.fullmatch(r"\+[1-9]\d{7,14}", phone):
        raise HTTPException(status_code=422, detail="Enter a phone number in international format, such as +60123456789")
    return phone


def _otp_hash(phone: str, purpose: str, code: str) -> str:
    message = f"{phone}:{purpose}:{code}".encode()
    return hmac.digest(OTP_SECRET.encode(), message, "sha256").hex()


def _get_buyer_by_phone(db: Session, phone: str):
    digits = re.sub(r"\D", "", phone)
    return db.execute(
        text("""
            SELECT u.user_id, u.full_name, u.email, u.phone, u.status
            FROM users AS u
            JOIN user_roles AS ur ON ur.user_id = u.user_id
            JOIN roles AS r ON r.role_id = ur.role_id AND r.role_name = 'buyer'
            WHERE regexp_replace(coalesce(u.phone, ''), '[^0-9]', '', 'g') = :phone
        """),
        {"phone": digits},
    ).mappings().one_or_none()


def _buyer_role_id(db: Session) -> int:
    role_id = db.execute(text("SELECT role_id FROM roles WHERE role_name = 'buyer'")).scalar_one_or_none()
    if role_id is None:
        role_id = db.execute(text("INSERT INTO roles (role_name) VALUES ('buyer') RETURNING role_id")).scalar_one()
    return role_id


def _send_phone_otp(phone: str, purpose: str, code: str) -> str:
    # Local development should work without AWS credentials; production can opt in to SNS.
    provider = os.getenv("SMS_PROVIDER", "console").strip().lower()
    if provider == "console":
        logger.warning("DEV ONLY OTP (%s) for phone ending %s: %s", purpose, phone[-4:], code)
        return "console"
    if provider != "sns":
        raise ValueError("SMS_PROVIDER must be 'sns' or 'console'")

    sns = boto3.client("sns", region_name=os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION"))
    sns.publish(
        PhoneNumber=phone,
        Message=f"Your Paradise verification code is {code}. It expires in {OTP_TTL_MINUTES} minutes.",
    )
    return "sns"


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> UserResponse:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Bearer token required")
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = int(payload["sub"])
    except (JWTError, KeyError, TypeError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    user = db.execute(
        text("""
            SELECT u.user_id, u.full_name, u.email, u.phone, u.status,
                   COALESCE(
                       (SELECT r.role_name
                        FROM user_roles AS ur
                        JOIN roles AS r ON r.role_id = ur.role_id
                        WHERE ur.user_id = u.user_id
                        ORDER BY CASE r.role_name WHEN 'admin' THEN 1 WHEN 'seller' THEN 2 ELSE 3 END
                        LIMIT 1),
                       'buyer'
                   ) AS role
            FROM users AS u
            WHERE u.user_id = :user_id AND u.status = 'active'
        """),
        {"user_id": user_id},
    ).mappings().one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")
    return UserResponse(**user)


def get_current_admin(
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Require the authenticated user to have the admin role."""
    is_admin = db.execute(
        text("""
            SELECT 1
            FROM user_roles AS ur
            JOIN roles AS r ON r.role_id = ur.role_id
            WHERE ur.user_id = :user_id AND r.role_name = 'admin'
            LIMIT 1
        """),
        {"user_id": current_user.user_id},
    ).first()
    if is_admin is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin role required",
        )
    return current_user


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> AuthResponse:
    if payload.phone:
        raise HTTPException(status_code=400, detail="Phone signup requires OTP. Use /auth/phone/send-otp and /auth/phone/verify-otp.")
    email = str(payload.email).lower()
    existing = db.execute(text("SELECT user_id FROM users WHERE lower(email) = :email"), {"email": email}).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    try:
        user = db.execute(
            text("""
                INSERT INTO users (full_name, email, password_hash, phone)
                VALUES (:full_name, :email, :password_hash, :phone)
                RETURNING user_id, full_name, email, phone, status
            """),
            {
                "full_name": payload.full_name.strip(),
                "email": email,
                "password_hash": password_hash.hash(payload.password),
                "phone": payload.phone,
            },
        ).mappings().one()
        buyer_role = _buyer_role_id(db)
        db.execute(
            text("INSERT INTO user_roles (user_id, role_id) VALUES (:user_id, :role_id)"),
            {"user_id": user["user_id"], "role_id": buyer_role},
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    user_response = UserResponse(**user)
    return AuthResponse(access_token=_create_access_token(user_response.user_id, email), user=user_response)


@router.post("/phone/send-otp")
def send_phone_otp(payload: SendPhoneOtpRequest, db: Session = Depends(get_db)) -> dict[str, str | int]:
    phone = _normalize_phone(payload.phone)
    if payload.purpose == "signup":
        if not payload.full_name or not payload.email or not payload.password:
            raise HTTPException(status_code=422, detail="Signup requires full_name, email, and password")
        email = str(payload.email).lower()
        email_exists = db.execute(text("SELECT 1 FROM users WHERE lower(email) = :email"), {"email": email}).first()
        phone_exists = db.execute(
            text("SELECT 1 FROM users WHERE regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') = :phone"),
            {"phone": re.sub(r"\D", "", phone)},
        ).first()
        if email_exists:
            raise HTTPException(status_code=409, detail="Email is already registered")
        if phone_exists:
            raise HTTPException(status_code=409, detail="Phone number is already registered")
    elif _get_buyer_by_phone(db, phone) is None:
        raise HTTPException(status_code=404, detail="No customer account is registered with this phone number")

    prior = db.execute(
        text("SELECT created_at FROM phone_otp_codes WHERE phone = :phone AND purpose = :purpose"),
        {"phone": phone, "purpose": payload.purpose},
    ).mappings().one_or_none()
    now = datetime.now(timezone.utc)
    if prior and prior["created_at"] > now - timedelta(seconds=OTP_RESEND_SECONDS):
        raise HTTPException(status_code=429, detail="Please wait before requesting another code")

    code = f"{secrets.randbelow(1_000_000):06d}"
    db.execute(
        text("""
            INSERT INTO phone_otp_codes (phone, purpose, code_hash, expires_at, attempts, consumed_at, created_at)
            VALUES (:phone, :purpose, :code_hash, :expires_at, 0, NULL, :created_at)
            ON CONFLICT (phone, purpose) DO UPDATE SET
                code_hash = EXCLUDED.code_hash,
                expires_at = EXCLUDED.expires_at,
                attempts = 0,
                consumed_at = NULL,
                created_at = EXCLUDED.created_at
        """),
        {
            "phone": phone,
            "purpose": payload.purpose,
            "code_hash": _otp_hash(phone, payload.purpose, code),
            "expires_at": now + timedelta(minutes=OTP_TTL_MINUTES),
            "created_at": now,
        },
    )
    db.commit()

    try:
        delivery_method = _send_phone_otp(phone, payload.purpose, code)
    except Exception:
        logger.exception("AWS SNS failed to publish a phone OTP (purpose=%s)", payload.purpose)
        db.execute(
            text("UPDATE phone_otp_codes SET consumed_at = :now WHERE phone = :phone AND purpose = :purpose"),
            {"now": now, "phone": phone, "purpose": payload.purpose},
        )
        db.commit()
        raise HTTPException(status_code=503, detail="Could not send the SMS code. Please try again later.")
    message = "Development code printed to the backend terminal" if delivery_method == "console" else "Verification code sent"
    return {"message": message, "delivery_method": delivery_method, "expires_in_seconds": OTP_TTL_MINUTES * 60}


@router.post("/phone/verify-otp", response_model=AuthResponse)
def verify_phone_otp(payload: VerifyPhoneOtpRequest, db: Session = Depends(get_db)) -> AuthResponse:
    phone = _normalize_phone(payload.phone)
    otp = db.execute(
        text("""
            SELECT otp_id, code_hash, expires_at, attempts, consumed_at
            FROM phone_otp_codes
            WHERE phone = :phone AND purpose = :purpose
            FOR UPDATE
        """),
        {"phone": phone, "purpose": payload.purpose},
    ).mappings().one_or_none()
    now = datetime.now(timezone.utc)
    if otp is None or otp["consumed_at"] is not None or otp["expires_at"] <= now:
        raise HTTPException(status_code=400, detail="Code is invalid or expired. Request a new code.")
    if otp["attempts"] >= OTP_MAX_ATTEMPTS:
        raise HTTPException(status_code=429, detail="Too many attempts. Request a new code.")
    if not hmac.compare_digest(otp["code_hash"], _otp_hash(phone, payload.purpose, payload.code)):
        db.execute(text("UPDATE phone_otp_codes SET attempts = attempts + 1 WHERE otp_id = :id"), {"id": otp["otp_id"]})
        db.commit()
        raise HTTPException(status_code=400, detail="Incorrect verification code")

    try:
        if payload.purpose == "signup":
            if not payload.full_name or not payload.email or not payload.password:
                raise HTTPException(status_code=422, detail="Signup requires full_name, email, and password")
            email = str(payload.email).lower()
            if db.execute(text("SELECT 1 FROM users WHERE lower(email) = :email"), {"email": email}).first():
                raise HTTPException(status_code=409, detail="Email is already registered")
            user = db.execute(
                text("""
                    INSERT INTO users (full_name, email, password_hash, phone)
                    VALUES (:full_name, :email, :password_hash, :phone)
                    RETURNING user_id, full_name, email, phone, status
                """),
                {
                    "full_name": payload.full_name.strip(),
                    "email": email,
                    "password_hash": password_hash.hash(payload.password),
                    "phone": phone,
                },
            ).mappings().one()
            db.execute(
                text("INSERT INTO user_roles (user_id, role_id) VALUES (:user_id, :role_id)"),
                {"user_id": user["user_id"], "role_id": _buyer_role_id(db)},
            )
        else:
            user = _get_buyer_by_phone(db, phone)
            if user is None or user["status"] != "active":
                raise HTTPException(status_code=403, detail="Customer account is not active")

        db.execute(text("UPDATE phone_otp_codes SET consumed_at = :now WHERE otp_id = :id"), {"now": now, "id": otp["otp_id"]})
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Email or phone number is already registered")

    user_response = UserResponse(**{key: user[key] for key in UserResponse.model_fields})
    return AuthResponse(access_token=_create_access_token(user_response.user_id, user_response.email), user=user_response)


@router.post("/signin", response_model=AuthResponse)
@router.post("/login", response_model=AuthResponse, include_in_schema=False)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthResponse:
    identifier = payload.identifier
    query_by_email = "@" in identifier
    if not query_by_email:
        raise HTTPException(status_code=400, detail="Phone sign in requires an SMS code. Use /auth/phone/send-otp and /auth/phone/verify-otp.")
    user = db.execute(
        text("""
            SELECT u.user_id, u.full_name, u.email, u.password_hash, u.phone, u.status
            FROM users AS u
            WHERE lower(u.email) = lower(:identifier)
        """),
        {"identifier": identifier},
    ).mappings().one_or_none()

    if user is None or not password_hash.verify(payload.password, user["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if user["status"] != "active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is not active")

    role = db.execute(
        text("""SELECT r.role_name FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
               WHERE ur.user_id = :user_id ORDER BY CASE r.role_name WHEN 'admin' THEN 1 WHEN 'seller' THEN 2 ELSE 3 END LIMIT 1"""),
        {"user_id": user["user_id"]},
    ).scalar_one_or_none()
    user_response = UserResponse(**{key: user[key] for key in UserResponse.model_fields if key in user}, role=role or "buyer")
    return AuthResponse(access_token=_create_access_token(user_response.user_id, user_response.email), user=user_response)


@router.get("/me", response_model=UserResponse)
def me(current_user: UserResponse = Depends(get_current_user)) -> UserResponse:
    return current_user
