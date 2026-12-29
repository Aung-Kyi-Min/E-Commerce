from datetime import datetime, timezone
from typing import Literal

from fastapi import FastAPI, HTTPException, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

from .auth import router as auth_router
from .orders import router as orders_router
from .seller_products import router as seller_products_router

app = FastAPI(title="E-Commerce API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(auth_router)
app.include_router(orders_router)
app.include_router(seller_products_router)

UserRole = Literal["customer", "seller", "admin"]
AccountStatus = Literal["active", "inactive"]


class UserBase(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=255)
    role: UserRole = "customer"
    status: AccountStatus = "active"


class UserCreate(UserBase):
    pass


class UserUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    email: str | None = Field(default=None, min_length=5, max_length=255)
    role: UserRole | None = None
    status: AccountStatus | None = None


class User(UserBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


ProductCategory = Literal["electronics", "fashion", "home", "beauty", "other"]
ProductStatus = Literal["active", "inactive"]


class ProductBase(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    description: str = Field(default="", max_length=1000)
    price: float = Field(gt=0)
    stock: int = Field(ge=0)
    category: ProductCategory = "other"
    status: ProductStatus = "active"


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    description: str | None = Field(default=None, max_length=1000)
    price: float | None = Field(default=None, gt=0)
    stock: int | None = Field(default=None, ge=0)
    category: ProductCategory | None = None
    status: ProductStatus | None = None


class Product(ProductBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


users: dict[int, User] = {
    1: User(
        id=1,
        name="Aye Aye",
        email="aye@example.com",
        role="customer",
        status="active",
        created_at=datetime.now(timezone.utc),
    ),
    2: User(
        id=2,
        name="Ko Min",
        email="min@example.com",
        role="seller",
        status="active",
        created_at=datetime.now(timezone.utc),
    ),
}

products: dict[int, Product] = {
    1: Product(
        id=1,
        name="Wireless Headphones",
        description="Bluetooth over-ear headphones.",
        price=79.99,
        stock=24,
        category="electronics",
        status="active",
        created_at=datetime.now(timezone.utc),
    ),
    2: Product(
        id=2,
        name="Canvas Backpack",
        description="Lightweight everyday backpack.",
        price=42.50,
        stock=12,
        category="fashion",
        status="active",
        created_at=datetime.now(timezone.utc),
    ),
}


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/admin/users", response_model=list[User])
def list_users(
    search: str | None = Query(default=None, min_length=1),
    role: UserRole | None = None,
    status_filter: AccountStatus | None = Query(default=None, alias="status"),
) -> list[User]:
    result = list(users.values())
    if search:
        query = search.lower()
        result = [
            user
            for user in result
            if query in user.name.lower() or query in user.email.lower()
        ]
    if role:
        result = [user for user in result if user.role == role]
    if status_filter:
        result = [user for user in result if user.status == status_filter]
    return sorted(result, key=lambda user: user.id, reverse=True)


@app.post("/api/admin/users", response_model=User, status_code=status.HTTP_201_CREATED)
def create_user(payload: UserCreate) -> User:
    if any(user.email.lower() == payload.email.lower() for user in users.values()):
        raise HTTPException(status_code=409, detail="Email is already in use")
    user_id = max(users, default=0) + 1
    user = User(
        id=user_id,
        created_at=datetime.now(timezone.utc),
        **payload.model_dump(),
    )
    users[user_id] = user
    return user


@app.get("/api/admin/users/{user_id}", response_model=User)
def get_user(user_id: int) -> User:
    user = users.get(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@app.put("/api/admin/users/{user_id}", response_model=User)
def update_user(user_id: int, payload: UserUpdate) -> User:
    current = get_user(user_id)
    updates = payload.model_dump(exclude_unset=True)
    email = updates.get("email")
    if email and any(
        user.id != user_id and user.email.lower() == email.lower()
        for user in users.values()
    ):
        raise HTTPException(status_code=409, detail="Email is already in use")
    updated = current.model_copy(update=updates)
    users[user_id] = updated
    return updated


@app.delete("/api/admin/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: int) -> Response:
    get_user(user_id)
    del users[user_id]
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/api/admin/products", response_model=list[Product])
def list_products(
    search: str | None = Query(default=None, min_length=1),
    category: ProductCategory | None = None,
    status_filter: ProductStatus | None = Query(default=None, alias="status"),
) -> list[Product]:
    result = list(products.values())
    if search:
        query = search.lower()
        result = [
            product
            for product in result
            if query in product.name.lower() or query in product.description.lower()
        ]
    if category:
        result = [product for product in result if product.category == category]
    if status_filter:
        result = [product for product in result if product.status == status_filter]
    return sorted(result, key=lambda product: product.id, reverse=True)


@app.post(
    "/api/admin/products",
    response_model=Product,
    status_code=status.HTTP_201_CREATED,
)
def create_product(payload: ProductCreate) -> Product:
    product_id = max(products, default=0) + 1
    product = Product(
        id=product_id,
        created_at=datetime.now(timezone.utc),
        **payload.model_dump(),
    )
    products[product_id] = product
    return product


@app.get("/api/admin/products/{product_id}", response_model=Product)
def get_product(product_id: int) -> Product:
    product = products.get(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@app.put("/api/admin/products/{product_id}", response_model=Product)
def update_product(product_id: int, payload: ProductUpdate) -> Product:
    current = get_product(product_id)
    updated = current.model_copy(update=payload.model_dump(exclude_unset=True))
    products[product_id] = updated
    return updated


@app.delete("/api/admin/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: int) -> Response:
    get_product(product_id)
    del products[product_id]
    return Response(status_code=status.HTTP_204_NO_CONTENT)
