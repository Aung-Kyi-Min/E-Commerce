"""Database-backed product management for administrators."""

from datetime import datetime
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import UserResponse, get_current_admin
from .database import get_db


router = APIRouter(prefix="/api/admin/products", tags=["Admin products"])
ProductCategory = Literal["electronics", "fashion", "home", "beauty", "accessories", "other"]
ProductStatus = Literal["active", "inactive", "draft", "archived"]


class ProductPayload(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    description: str = Field(default="", max_length=2000)
    price: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    stock: int = Field(ge=0)
    category: ProductCategory = "other"
    status: ProductStatus = "active"
    seller_id: int | None = Field(default=None, ge=1)


class ProductResponse(BaseModel):
    id: int
    seller_id: int
    seller_name: str
    name: str
    description: str
    price: Decimal
    stock: int
    category: str
    status: str
    created_at: datetime


def _product_select(where: str) -> str:
    return f"""
        SELECT p.product_id AS id,
               p.seller_id,
               sp.shop_name AS seller_name,
               p.product_name AS name,
               COALESCE(p.description, '') AS description,
               p.price,
               p.stock_quantity AS stock,
               COALESCE(lower(MIN(c.category_name)), 'other') AS category,
               p.status,
               p.created_at
        FROM products AS p
        JOIN seller_profiles AS sp ON sp.seller_id = p.seller_id
        LEFT JOIN product_categories AS pc ON pc.product_id = p.product_id
        LEFT JOIN categories AS c ON c.category_id = pc.category_id
        WHERE {where}
        GROUP BY p.product_id, sp.shop_name
    """


def _get_product(db: Session, product_id: int) -> ProductResponse:
    row = db.execute(
        text(_product_select("p.product_id = :product_id")),
        {"product_id": product_id},
    ).mappings().one_or_none()
    if row is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return ProductResponse(**dict(row))


def _seller_id(db: Session, requested: int | None) -> int:
    if requested is not None:
        exists = db.execute(
            text("SELECT seller_id FROM seller_profiles WHERE seller_id = :seller_id"),
            {"seller_id": requested},
        ).scalar_one_or_none()
        if exists is None:
            raise HTTPException(status_code=404, detail="Seller not found")
        return requested
    seller = db.execute(
        text("""
            SELECT seller_id
            FROM seller_profiles
            WHERE approval_status = 'approved'
            ORDER BY seller_id
            LIMIT 1
        """),
    ).scalar_one_or_none()
    if seller is None:
        raise HTTPException(status_code=422, detail="An approved seller is required before adding products")
    return seller


def _replace_category(db: Session, product_id: int, category: str) -> None:
    db.execute(text("DELETE FROM product_categories WHERE product_id = :product_id"), {"product_id": product_id})
    category_id = db.execute(
        text("""
            INSERT INTO categories (category_name)
            VALUES (:category)
            ON CONFLICT (category_name) DO UPDATE SET category_name = EXCLUDED.category_name
            RETURNING category_id
        """),
        {"category": category},
    ).scalar_one()
    db.execute(
        text("INSERT INTO product_categories (product_id, category_id) VALUES (:product_id, :category_id)"),
        {"product_id": product_id, "category_id": category_id},
    )


@router.get("", response_model=list[ProductResponse])
def list_admin_products(
    search: str | None = Query(default=None, min_length=1, max_length=255),
    category: ProductCategory | None = None,
    status_filter: ProductStatus | None = Query(default=None, alias="status"),
    current_admin: UserResponse = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> list[ProductResponse]:
    del current_admin
    filters = ["TRUE"]
    params: dict[str, object] = {}
    if search:
        filters.append("(p.product_name ILIKE :search_pattern OR COALESCE(p.description, '') ILIKE :search_pattern OR sp.shop_name ILIKE :search_pattern)")
        params["search_pattern"] = f"%{search}%"
    if category:
        filters.append("EXISTS (SELECT 1 FROM product_categories pc2 JOIN categories c2 ON c2.category_id = pc2.category_id WHERE pc2.product_id = p.product_id AND lower(c2.category_name) = :category)")
        params["category"] = category
    if status_filter:
        filters.append("p.status = :status")
        params["status"] = status_filter
    rows = db.execute(
        text(_product_select(" AND ".join(filters)) + " ORDER BY p.created_at DESC, p.product_id DESC"),
        params,
    ).mappings().all()
    return [ProductResponse(**dict(row)) for row in rows]


@router.get("/{product_id}", response_model=ProductResponse)
def read_admin_product(
    product_id: int,
    current_admin: UserResponse = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> ProductResponse:
    del current_admin
    return _get_product(db, product_id)


@router.post("", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
def create_admin_product(
    payload: ProductPayload,
    current_admin: UserResponse = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> ProductResponse:
    del current_admin
    seller_id = _seller_id(db, payload.seller_id)
    try:
        product_id = db.execute(
            text("""
                INSERT INTO products (seller_id, product_name, description, price, stock_quantity, status)
                VALUES (:seller_id, :name, :description, :price, :stock, :status)
                RETURNING product_id
            """),
            {"seller_id": seller_id, "name": payload.name.strip(), "description": payload.description.strip(), "price": payload.price, "stock": payload.stock, "status": payload.status},
        ).scalar_one()
        _replace_category(db, product_id, payload.category)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Product could not be saved")
    return _get_product(db, product_id)


@router.put("/{product_id}", response_model=ProductResponse)
def update_admin_product(
    product_id: int,
    payload: ProductPayload,
    current_admin: UserResponse = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> ProductResponse:
    del current_admin
    existing = _get_product(db, product_id)
    seller_id = _seller_id(db, payload.seller_id) if payload.seller_id is not None else existing.seller_id
    result = db.execute(
        text("""
            UPDATE products
            SET seller_id = :seller_id, product_name = :name, description = :description,
                price = :price, stock_quantity = :stock, status = :status
            WHERE product_id = :product_id
        """),
        {"seller_id": seller_id, "name": payload.name.strip(), "description": payload.description.strip(), "price": payload.price, "stock": payload.stock, "status": payload.status, "product_id": product_id},
    )
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    _replace_category(db, product_id, payload.category)
    db.commit()
    return _get_product(db, product_id)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_admin_product(
    product_id: int,
    current_admin: UserResponse = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Response:
    del current_admin
    _get_product(db, product_id)
    db.execute(text("DELETE FROM products WHERE product_id = :product_id"), {"product_id": product_id})
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
