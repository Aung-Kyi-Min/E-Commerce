"""Customer order history endpoint."""

from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from .auth import UserResponse, get_current_user
from .database import get_db


router = APIRouter(prefix="/orders", tags=["Orders"])


class OrderItemResponse(BaseModel):
    order_item_id: int
    product_name: str
    quantity: int
    unit_price: Decimal
    shop_name: str
    seller_status: str


class OrderResponse(BaseModel):
    order_id: int
    created_at: datetime
    total_amount: Decimal
    order_status: str
    items: list[OrderItemResponse]


@router.get("/my", response_model=list[OrderResponse])
def get_my_orders(
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[OrderResponse]:
    rows = db.execute(
        text("""
            SELECT
                o.order_id,
                o.created_at,
                o.total_amount,
                o.order_status,
                oi.order_item_id,
                p.product_name,
                oi.quantity,
                oi.unit_price,
                sp.shop_name,
                so.status AS seller_status
            FROM orders AS o
            LEFT JOIN seller_orders AS so ON so.order_id = o.order_id
            LEFT JOIN order_items AS oi ON oi.seller_order_id = so.seller_order_id
            LEFT JOIN products AS p ON p.product_id = oi.product_id
            LEFT JOIN seller_profiles AS sp ON sp.seller_id = so.seller_id
            WHERE o.user_id = :user_id
            ORDER BY o.created_at DESC, oi.order_item_id
        """),
        {"user_id": current_user.user_id},
    ).mappings().all()

    orders_by_id: dict[int, OrderResponse] = {}
    for row in rows:
        order_id = row["order_id"]
        if order_id not in orders_by_id:
            orders_by_id[order_id] = OrderResponse(
                order_id=order_id,
                created_at=row["created_at"],
                total_amount=row["total_amount"],
                order_status=row["order_status"],
                items=[],
            )
        if row["order_item_id"] is not None:
            orders_by_id[order_id].items.append(
                OrderItemResponse(
                    order_item_id=row["order_item_id"],
                    product_name=row["product_name"],
                    quantity=row["quantity"],
                    unit_price=row["unit_price"],
                    shop_name=row["shop_name"],
                    seller_status=row["seller_status"],
                )
            )
    return list(orders_by_id.values())
