"""Public product discovery endpoints for the multi-seller marketplace."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from .database import get_db

router = APIRouter(prefix="/catalog", tags=["Catalog"])


@router.get("/categories")
def list_categories(db: Session = Depends(get_db)) -> list[dict]:
    rows = db.execute(text("""
        SELECT c.category_id, c.category_name, c.parent_category_id,
               COUNT(DISTINCT pc.product_id) AS product_count
        FROM categories c
        LEFT JOIN product_categories pc ON pc.category_id = c.category_id
        LEFT JOIN products p ON p.product_id = pc.product_id AND p.status = 'active' AND p.stock_quantity > 0
        GROUP BY c.category_id
        ORDER BY c.parent_category_id NULLS FIRST, c.category_name
    """)).mappings().all()
    return [dict(row) for row in rows]


@router.get("/products")
def list_products(
    q: str | None = Query(default=None, max_length=120),
    category: str | None = Query(default=None, max_length=150),
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    condition: str | None = Query(default=None, pattern="^(new|like_new|good|fair)$"),
    special: str | None = Query(default=None, pattern="^(deals|preloved|new_arrivals)$"),
    sort: str = Query(default="featured", pattern="^(featured|newest|price_asc|price_desc|popular)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=60),
    db: Session = Depends(get_db),
) -> dict:
    order_by = {
        "featured": "p.is_featured DESC, p.created_at DESC",
        "newest": "p.created_at DESC",
        "price_asc": "p.price ASC, p.product_id DESC",
        "price_desc": "p.price DESC, p.product_id DESC",
        "popular": "p.sales_count DESC, p.average_rating DESC, p.created_at DESC",
    }[sort]
    conditions = ["p.status = 'active'", "p.stock_quantity > 0", "sp.approval_status = 'approved'"]
    params: dict = {"limit": page_size, "offset": (page - 1) * page_size}
    if q:
        conditions.append("(p.product_name ILIKE :q OR p.description ILIKE :q OR sp.shop_name ILIKE :q)")
        params["q"] = f"%{q.strip()}%"
    if category:
        conditions.append("EXISTS (SELECT 1 FROM product_categories pc JOIN categories c ON c.category_id = pc.category_id WHERE pc.product_id = p.product_id AND (c.category_name = :category OR c.parent_category_id = (SELECT category_id FROM categories WHERE category_name = :category)))")
        params["category"] = category
    if min_price is not None:
        conditions.append("p.price >= :min_price")
        params["min_price"] = min_price
    if max_price is not None:
        conditions.append("p.price <= :max_price")
        params["max_price"] = max_price
    if condition:
        conditions.append("p.item_condition = :condition")
        params["condition"] = condition
    if special == "deals":
        conditions.append("p.compare_at_price > p.price")
    elif special == "preloved":
        conditions.append("p.item_condition <> 'new'")
    elif special == "new_arrivals":
        conditions.append("p.created_at >= now() - interval '30 days'")
    where = " AND ".join(conditions)
    count = db.execute(text(f"SELECT COUNT(DISTINCT p.product_id) FROM products p JOIN seller_profiles sp ON sp.seller_id = p.seller_id WHERE {where}"), params).scalar_one()
    rows = db.execute(text(f"""
        SELECT p.product_id, p.product_name AS name, p.description, p.price,
               p.compare_at_price AS old_price, p.item_condition AS condition,
               p.image_url, p.image_urls, p.created_at, p.average_rating AS rating,
               p.review_count AS reviews, p.is_featured,
               (p.created_at >= now() - interval '30 days') AS is_new,
               c.category_name AS category, sp.shop_name AS seller,
               sp.approval_status AS seller_status,
               EXISTS (SELECT 1 FROM seller_promotions promo WHERE promo.product_id = p.product_id
                       AND promo.status = 'active' AND promo.starts_at <= now() AND promo.ends_at > now()
                       AND promo.budget_remaining > 0) AS sponsored
        FROM products p
        JOIN seller_profiles sp ON sp.seller_id = p.seller_id
        LEFT JOIN LATERAL (SELECT c.category_name FROM product_categories pc JOIN categories c USING (category_id)
                           WHERE pc.product_id = p.product_id ORDER BY c.category_name LIMIT 1) c ON true
        WHERE {where}
        ORDER BY sponsored DESC, {order_by}
        LIMIT :limit OFFSET :offset
    """), params).mappings().all()
    return {"items": [dict(row) for row in rows], "page": page, "page_size": page_size, "total": count, "pages": (count + page_size - 1) // page_size}


@router.get("/featured")
def featured_products(limit: int = Query(default=8, ge=1, le=24), db: Session = Depends(get_db)) -> dict:
    return list_products(q=None, category=None, min_price=None, max_price=None, condition=None, special=None, sort="popular", page=1, page_size=limit, db=db)


@router.get("/products/{product_id}")
def product_detail(product_id: int, db: Session = Depends(get_db)) -> dict:
    row = db.execute(text("""
        SELECT p.product_id, p.product_name AS name, p.description, p.price,
               p.compare_at_price AS old_price, p.item_condition AS condition,
               p.image_url, p.image_urls, p.features, p.stock_quantity, p.average_rating AS rating,
               p.review_count AS reviews, sp.seller_id, sp.shop_name AS seller,
               sp.shop_description AS seller_description
        FROM products p JOIN seller_profiles sp ON sp.seller_id = p.seller_id
        WHERE p.product_id = :product_id AND p.status = 'active'
          AND p.stock_quantity > 0 AND sp.approval_status = 'approved'
    """), {"product_id": product_id}).mappings().one_or_none()
    if row is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return dict(row)


@router.get("/sellers")
def list_sellers(q: str | None = Query(default=None, max_length=120), db: Session = Depends(get_db)) -> list[dict]:
    rows = db.execute(text("""
        SELECT sp.seller_id, sp.shop_name, sp.shop_description,
               COUNT(p.product_id) AS active_listings
        FROM seller_profiles sp
        LEFT JOIN products p ON p.seller_id = sp.seller_id AND p.status = 'active' AND p.stock_quantity > 0
        WHERE sp.approval_status = 'approved'
          AND (:q IS NULL OR sp.shop_name ILIKE :pattern OR sp.shop_description ILIKE :pattern)
        GROUP BY sp.seller_id, sp.shop_name, sp.shop_description
        ORDER BY active_listings DESC, sp.shop_name
    """), {"q": q, "pattern": f"%{q}%" if q else None}).mappings().all()
    return [dict(row) for row in rows]


@router.get("/products/{product_id}/reviews")
def product_reviews(
    product_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=5, ge=1, le=50),
    db: Session = Depends(get_db),
) -> dict:
    exists = db.execute(text("SELECT 1 FROM products WHERE product_id = :product_id AND status = 'active'"), {"product_id": product_id}).first()
    if exists is None:
        raise HTTPException(status_code=404, detail="Product not found")
    total = db.execute(text("SELECT COUNT(*) FROM product_reviews WHERE product_id = :product_id AND status = 'published'"), {"product_id": product_id}).scalar_one()
    rows = db.execute(text("""
        SELECT r.review_id, u.full_name AS reviewer, r.rating,
               r.review_text AS comment, r.image_url, r.created_at,
               r.is_verified_purchase
        FROM product_reviews r JOIN users u ON u.user_id = r.user_id
        WHERE r.product_id = :product_id AND r.status = 'published'
        ORDER BY r.created_at DESC, r.review_id DESC
        LIMIT :limit OFFSET :offset
    """), {"product_id": product_id, "limit": page_size, "offset": (page - 1) * page_size}).mappings().all()
    return {"items": [dict(row) for row in rows], "page": page, "page_size": page_size, "total": total, "pages": (total + page_size - 1) // page_size}
