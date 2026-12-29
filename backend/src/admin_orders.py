"""Admin order monitoring endpoints."""

from datetime import datetime
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from .auth import UserResponse, get_current_admin
from .database import get_db


router = APIRouter(prefix="/api/admin/orders", tags=["Admin orders"])
OrderStatus = Literal["pending", "paid", "processing", "shipped", "delivered", "cancelled", "refunded"]


class AdminOrder(BaseModel):
    order_id: int
    created_at: datetime
    total_amount: Decimal
    order_status: str
    customer_name: str
    customer_email: str
    item_count: int


class OrderStatusUpdate(BaseModel):
    status: OrderStatus


def _order_query(where_clause: str) -> str:
    return f"""
        SELECT o.order_id, o.created_at, o.total_amount, o.order_status,
               u.full_name AS customer_name, u.email AS customer_email,
               COUNT(oi.order_item_id)::int AS item_count
        FROM orders AS o
        JOIN users AS u ON u.user_id = o.user_id
        LEFT JOIN seller_orders AS so ON so.order_id = o.order_id
        LEFT JOIN order_items AS oi ON oi.seller_order_id = so.seller_order_id
        WHERE {where_clause}
        GROUP BY o.order_id, u.full_name, u.email
    """


@router.get("", response_model=list[AdminOrder])
def list_admin_orders(
    search: str | None = Query(default=None, min_length=1),
    status_filter: OrderStatus | None = Query(default=None, alias="status"),
    current_admin: UserResponse = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> list[AdminOrder]:
    del current_admin
    rows = db.execute(
        text(_order_query("(:status IS NULL OR o.order_status = :status) AND (:search IS NULL OR CAST(o.order_id AS TEXT) = :search OR lower(u.full_name) LIKE lower(:search_pattern) OR lower(u.email) LIKE lower(:search_pattern))") + " ORDER BY o.created_at DESC"),
        {"status": status_filter, "search": search, "search_pattern": f"%{search}%" if search else None},
    ).mappings().all()
    return [AdminOrder(**dict(row)) for row in rows]


@router.patch("/{order_id}/status", response_model=AdminOrder)
def update_admin_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    current_admin: UserResponse = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminOrder:
    del current_admin
    result = db.execute(text("UPDATE orders SET order_status = :status WHERE order_id = :order_id"), {"status": payload.status, "order_id": order_id})
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Order not found")
    db.commit()
    row = db.execute(text(_order_query("o.order_id = :order_id")), {"order_id": order_id}).mappings().one()
    return AdminOrder(**dict(row))
