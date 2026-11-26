from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.enums import LedgerEntryType, OrderStatus, PaymentStatus, ReturnStatus, UserRole
from app.models.order import Order, OrderItem
from app.models.restaurant import MenuItem, Restaurant
from app.models.review import Review
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.order import (
    OrderAddressUpdate,
    OrderCreate,
    OrderResponse,
    ReturnRequestCreate,
    ReviewCreate,
)
from app.services.order_service import PAYMENT_NOTE, add_ledger_entry, get_order_or_404, transition_order
from app.utils.pagination import build_paginated_response

router = APIRouter(prefix="/orders", tags=["orders"])


def get_own_order(db: Session, order_id: int, customer: User) -> Order:
    order = get_order_or_404(db, order_id)
    if order.customer_id != customer.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You cannot access this order")
    return order


@router.post("", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def create_order(
    payload: OrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("CUSTOMER")),
):
    restaurant = db.get(Restaurant, payload.restaurant_id)
    if not restaurant or not restaurant.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")

    order = Order(
        customer_id=current_user.id,
        restaurant_id=restaurant.id,
        status=OrderStatus.PLACED,
        delivery_address_text=payload.delivery_address_text.strip(),
        notes=payload.notes.strip() if payload.notes else None,
        subtotal_inr=0,
        payment_status=PaymentStatus.MOCK_PAID,
        return_status=ReturnStatus.NONE,
    )
    db.add(order)
    db.flush()

    # The subtotal always comes from database prices, never from the client.
    subtotal = 0
    for item_payload in payload.items:
        menu_item = db.get(MenuItem, item_payload.menu_item_id)
        if not menu_item:
            db.rollback()
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Menu item {item_payload.menu_item_id} not found")
        if menu_item.restaurant_id != restaurant.id:
            db.rollback()
            raise HTTPException(status_code=422, detail="All dishes must come from the same restaurant")
        if not menu_item.is_available:
            db.rollback()
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"{menu_item.name} is currently unavailable")
        db.add(OrderItem(
            order_id=order.id,
            menu_item_id=menu_item.id,
            item_name_snapshot=menu_item.name,
            unit_price_snapshot=menu_item.price_inr,
            quantity=item_payload.quantity,
        ))
        subtotal += menu_item.price_inr * item_payload.quantity

    order.subtotal_inr = subtotal
    add_ledger_entry(db, order, LedgerEntryType.MOCK_CHARGE, PAYMENT_NOTE, current_user)
    db.commit()
    db.refresh(order)
    return order


@router.get("/me", response_model=PaginatedResponse[OrderResponse])
def list_my_orders(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("CUSTOMER")),
):
    base = select(Order).where(Order.customer_id == current_user.id)
    total = db.scalar(select(func.count()).select_from(base.subquery()))
    orders = db.scalars(base.order_by(Order.id.desc()).offset((page - 1) * limit).limit(limit)).all()
    return build_paginated_response(orders, total, page, limit)


@router.get("/{order_id}", response_model=OrderResponse)
def get_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = get_order_or_404(db, order_id)

    if current_user.role == UserRole.CUSTOMER and order.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You cannot view this order")
    if current_user.role == UserRole.OWNER and order.restaurant_id != current_user.restaurant_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You cannot view this order")
    if current_user.role == UserRole.DELIVERY and order.delivery_partner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You cannot view this order")

    return order


@router.patch("/{order_id}", response_model=OrderResponse)
def update_delivery_address(
    order_id: int,
    payload: OrderAddressUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("CUSTOMER")),
):
    order = get_own_order(db, order_id, current_user)
    if order.status != OrderStatus.PLACED:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Address can only be changed while the order is PLACED")
    order.delivery_address_text = payload.delivery_address_text.strip()
    db.commit()
    db.refresh(order)
    return order


@router.patch("/{order_id}/cancel", response_model=OrderResponse)
def cancel_my_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("CUSTOMER")),
):
    order = get_own_order(db, order_id, current_user)
    return transition_order(db, order, OrderStatus.CANCELLED, current_user)


@router.post("/{order_id}/review", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def review_order(
    order_id: int,
    payload: ReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("CUSTOMER")),
):
    order = get_own_order(db, order_id, current_user)
    if order.status != OrderStatus.DELIVERED:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You can review an order only after it is delivered")
    if order.review is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This order has already been reviewed")
    db.add(Review(
        order_id=order.id,
        customer_id=current_user.id,
        rating=payload.rating,
        comment=payload.comment.strip(),
    ))
    db.commit()
    db.refresh(order)
    return order


@router.post("/{order_id}/return-request", response_model=OrderResponse)
def request_return(
    order_id: int,
    payload: ReturnRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("CUSTOMER")),
):
    order = get_own_order(db, order_id, current_user)
    if order.status != OrderStatus.DELIVERED:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Returns can be requested only after delivery")
    if order.return_status != ReturnStatus.NONE:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A return has already been requested for this order")
    order.return_status = ReturnStatus.REQUESTED
    order.return_reason = payload.reason.strip()
    db.commit()
    db.refresh(order)
    return order
