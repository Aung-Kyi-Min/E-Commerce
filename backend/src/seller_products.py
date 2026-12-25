"""Seller-owned product catalog CRUD endpoints."""

from datetime import datetime
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import UserResponse, get_current_user
from .database import get_db


router = APIRouter(prefix="/seller/products", tags=["Seller products"])
ProductStatus = Literal["active", "draft", "archived"]


class ProductInput(BaseModel):
    product_name: str = Field(min_length=1, max_length=255)
    description: str | None = None
    price: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    stock_quantity: int = Field(default=0, ge=0)
    status: ProductStatus = "active"
    categories: list[str] = Field(default_factory=list, max_length=10)

    @field_validator("product_name")
    @classmethod
    def trim_product_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Product name cannot be blank")
        return value

    @field_validator("categories")
    @classmethod
    def clean_categories(cls, values: list[str]) -> list[str]:
        cleaned = [value.strip() for value in values]
        if any(not value for value in cleaned):
            raise ValueError("Category names cannot be blank")
        if len({value.casefold() for value in cleaned}) != len(cleaned):
            raise ValueError("Category names must be unique")
        if any(len(value) > 150 for value in cleaned):
            raise ValueError("Category names must be 150 characters or fewer")
        return cleaned


class ProductResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_id: int
    seller_id: int
    product_name: str
    description: str | None
    price: Decimal
    stock_quantity: int
    status: str
    created_at: datetime
    categories: list[str]


def get_approved_seller_id(db: Session, user_id: int) -> int:
    seller = db.execute(
        text("""
            SELECT seller_id
            FROM seller_profiles
            WHERE user_id = :user_id AND approval_status = 'approved'
        """),
        {"user_id": user_id},
    ).mappings().one_or_none()
    if seller is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="An approved seller profile is required to manage products",
        )
    return seller["seller_id"]


def ensure_product_name_is_unique(
    db: Session,
    seller_id: int,
    product_name: str,
    exclude_product_id: int | None = None,
) -> None:
    product_id_filter = ""
    params: dict[str, object] = {
        "seller_id": seller_id,
        "product_name": product_name,
    }
    if exclude_product_id is not None:
        product_id_filter = "AND product_id <> :exclude_product_id"
        params["exclude_product_id"] = exclude_product_id
    duplicate = db.execute(
        text(f"""
            SELECT 1
            FROM products
            WHERE seller_id = :seller_id
              AND lower(product_name) = lower(:product_name)
              {product_id_filter}
            LIMIT 1
        """),
        params,
    ).scalar_one_or_none()
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A product with this name already exists in your catalog",
        )


def get_product(db: Session, seller_id: int, product_id: int) -> ProductResponse:
    product = db.execute(
        text("""
            SELECT p.product_id, p.seller_id, p.product_name, p.description,
                   p.price, p.stock_quantity, p.status, p.created_at,
                   COALESCE(
                       array_agg(c.category_name ORDER BY c.category_name)
                           FILTER (WHERE c.category_id IS NOT NULL),
                       ARRAY[]::varchar[]
                   ) AS categories
            FROM products AS p
            LEFT JOIN product_categories AS pc ON pc.product_id = p.product_id
            LEFT JOIN categories AS c ON c.category_id = pc.category_id
            WHERE p.product_id = :product_id AND p.seller_id = :seller_id
            GROUP BY p.product_id
        """),
        {"product_id": product_id, "seller_id": seller_id},
    ).mappings().one_or_none()
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return ProductResponse(**product)


def replace_categories(db: Session, product_id: int, categories: list[str]) -> None:
    db.execute(
        text("DELETE FROM product_categories WHERE product_id = :product_id"),
        {"product_id": product_id},
    )
    for name in categories:
        category_id = db.execute(
            text("""
                INSERT INTO categories (category_name)
                VALUES (:category_name)
                ON CONFLICT (category_name) DO UPDATE
                    SET category_name = EXCLUDED.category_name
                RETURNING category_id
            """),
            {"category_name": name},
        ).scalar_one()
        db.execute(
            text("""
                INSERT INTO product_categories (product_id, category_id)
                VALUES (:product_id, :category_id)
            """),
            {"product_id": product_id, "category_id": category_id},
        )


@router.get("", response_model=list[ProductResponse])
def list_products(
    product_status: ProductStatus | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None, max_length=255),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ProductResponse]:
    seller_id = get_approved_seller_id(db, current_user.user_id)
    filters = ["p.seller_id = :seller_id"]
    params: dict[str, object] = {
        "seller_id": seller_id,
        "limit": limit,
        "offset": offset,
    }
    if product_status is not None:
        filters.append("p.status = :product_status")
        params["product_status"] = product_status
    if search:
        filters.append("(p.product_name ILIKE :search_pattern OR COALESCE(p.description, '') ILIKE :search_pattern)")
        params["search_pattern"] = f"%{search}%"

    rows = db.execute(
        text(f"""
            SELECT p.product_id, p.seller_id, p.product_name, p.description,
                   p.price, p.stock_quantity, p.status, p.created_at,
                   COALESCE(
                       array_agg(c.category_name ORDER BY c.category_name)
                           FILTER (WHERE c.category_id IS NOT NULL),
                       ARRAY[]::varchar[]
                   ) AS categories
            FROM products AS p
            LEFT JOIN product_categories AS pc ON pc.product_id = p.product_id
            LEFT JOIN categories AS c ON c.category_id = pc.category_id
            WHERE {' AND '.join(filters)}
            GROUP BY p.product_id
            ORDER BY p.created_at DESC, p.product_id DESC
            LIMIT :limit OFFSET :offset
        """),
        params,
    ).mappings().all()
    return [ProductResponse(**row) for row in rows]


@router.get("/{product_id}", response_model=ProductResponse)
def read_product(
    product_id: int,
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProductResponse:
    seller_id = get_approved_seller_id(db, current_user.user_id)
    return get_product(db, seller_id, product_id)


@router.post("", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductInput,
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProductResponse:
    seller_id = get_approved_seller_id(db, current_user.user_id)
    ensure_product_name_is_unique(db, seller_id, payload.product_name)
    try:
        product_id = db.execute(
            text("""
                INSERT INTO products
                    (seller_id, product_name, description, price, stock_quantity, status)
                VALUES
                    (:seller_id, :product_name, :description, :price, :stock_quantity, :status)
                RETURNING product_id
            """),
            {
                "seller_id": seller_id,
                "product_name": payload.product_name,
                "description": payload.description,
                "price": payload.price,
                "stock_quantity": payload.stock_quantity,
                "status": payload.status,
            },
        ).scalar_one()
        replace_categories(db, product_id, payload.categories)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Product could not be saved")
    return get_product(db, seller_id, product_id)


@router.put("/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: int,
    payload: ProductInput,
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProductResponse:
    seller_id = get_approved_seller_id(db, current_user.user_id)
    owned_product = db.execute(
        text("""
            SELECT 1
            FROM products
            WHERE product_id = :product_id AND seller_id = :seller_id
        """),
        {"product_id": product_id, "seller_id": seller_id},
    ).scalar_one_or_none()
    if owned_product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    ensure_product_name_is_unique(db, seller_id, payload.product_name, product_id)
    result = db.execute(
        text("""
            UPDATE products
            SET product_name = :product_name,
                description = :description,
                price = :price,
                stock_quantity = :stock_quantity,
                status = :status
            WHERE product_id = :product_id AND seller_id = :seller_id
            RETURNING product_id
        """),
        {
            "product_id": product_id,
            "seller_id": seller_id,
            "product_name": payload.product_name,
            "description": payload.description,
            "price": payload.price,
            "stock_quantity": payload.stock_quantity,
            "status": payload.status,
        },
    ).scalar_one_or_none()
    if result is None:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    try:
        replace_categories(db, product_id, payload.categories)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Product could not be updated")
    return get_product(db, seller_id, product_id)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(
    product_id: int,
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    seller_id = get_approved_seller_id(db, current_user.user_id)
    try:
        result = db.execute(
            text("""
                DELETE FROM products
                WHERE product_id = :product_id AND seller_id = :seller_id
                RETURNING product_id
            """),
            {"product_id": product_id, "seller_id": seller_id},
        ).scalar_one_or_none()
        if result is None:
            db.rollback()
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Product is referenced by a cart or order and cannot be deleted",
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
