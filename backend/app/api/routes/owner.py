from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.db.session import get_db
from app.models.enums import OrderStatus, ReturnStatus, UserRole
from app.models.order import Order
from app.models.restaurant import MenuItem
from app.models.user import User
from app.schemas.order import AssignDeliveryRequest, OrderResponse, ReturnDecisionRequest, StatusUpdateRequest
from app.schemas.restaurant import MenuItemCreate, MenuItemResponse, MenuItemUpdate
from app.schemas.user import DeliveryPartnerResponse
from app.services.order_service import get_order_or_404, refund_in_full, transition_order
from app.services.reminder_service import run_reminder_scan

router = APIRouter(prefix="/restaurant", tags=["restaurant owner"])


def get_current_owner(owner: User = Depends(require_role("OWNER"))) -> User:
    if owner.restaurant_id is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Owner is not linked to a restaurant")
    return owner


def get_owned_order(db: Session, order_id: int, owner: User) -> Order:
    order = get_order_or_404(db, order_id)
    if order.restaurant_id != owner.restaurant_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This order belongs to another restaurant")
    return order


# ---------- Menu ----------

@router.post("/menu-items", response_model=MenuItemResponse, status_code=status.HTTP_201_CREATED)
def create_menu_item(
    payload: MenuItemCreate,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_owner),
):
    data = payload.model_dump()
    data["image_url"] = str(payload.image_url) if payload.image_url else None
    item = MenuItem(restaurant_id=owner.restaurant_id, **data)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.patch("/menu-items/{item_id}", response_model=MenuItemResponse)
def update_menu_item(
    item_id: int,
    payload: MenuItemUpdate,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_owner),
):
    item = db.get(MenuItem, item_id)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Menu item not found")
    if item.restaurant_id != owner.restaurant_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This dish belongs to another restaurant")

    # Only the fields that were sent are changed.
    for field, value in payload.model_dump(exclude_unset=True).items():
        if field == "image_url" and value is not None:
            value = str(value)
        setattr(item, field, value)
    db.commit()
    db.refresh(item)
    return item


# ---------- Orders ----------

@router.get("/orders", response_model=list[OrderResponse])
def list_restaurant_orders(
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_owner),
):
    return db.scalars(
        select(Order)
        .where(Order.restaurant_id == owner.restaurant_id)
        .order_by(Order.id.desc())
    ).all()


@router.patch("/orders/{order_id}/status", response_model=OrderResponse)
def update_order_status(
    order_id: int,
    payload: StatusUpdateRequest,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_owner),
):
    if payload.status == OrderStatus.ASSIGNED:
        raise HTTPException(status_code=422, detail="Use /restaurant/orders/{id}/assign to assign a delivery partner")
    order = get_owned_order(db, order_id, owner)
    return transition_order(db, order, payload.status, owner)


@router.get("/delivery-partners", response_model=list[DeliveryPartnerResponse])
def list_delivery_partners(
    db: Session = Depends(get_db),
    _owner: User = Depends(get_current_owner),
):
    return db.scalars(select(User).where(User.role == UserRole.DELIVERY).order_by(User.full_name)).all()


@router.patch("/orders/{order_id}/assign", response_model=OrderResponse)
def assign_delivery_partner(
    order_id: int,
    payload: AssignDeliveryRequest,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_owner),
):
    order = get_owned_order(db, order_id, owner)
    partner = db.get(User, payload.delivery_partner_id)
    if not partner or partner.role != UserRole.DELIVERY:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Delivery partner not found")

    order.delivery_partner_id = partner.id
    return transition_order(db, order, OrderStatus.ASSIGNED, owner)


@router.post("/orders/{order_id}/return-decision", response_model=OrderResponse)
def decide_return(
    order_id: int,
    payload: ReturnDecisionRequest,
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_owner),
):
    order = get_owned_order(db, order_id, owner)
    if order.return_status != ReturnStatus.REQUESTED:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This return request has already been decided")

    order.return_admin_note = payload.admin_note.strip() if payload.admin_note else None
    if payload.decision == "approve":
        order.return_status = ReturnStatus.APPROVED
        refund_in_full(db, order, f"Refund for returned order #{order.id}", owner)
    else:
        order.return_status = ReturnStatus.REJECTED
    db.commit()
    db.refresh(order)
    return order


# ---------- Reminders ----------

@router.get("/reminders")
def list_reminders(
    db: Session = Depends(get_db),
    owner: User = Depends(get_current_owner),
):
    reminders = run_reminder_scan(db, owner.restaurant_id)
    items = [
        {
            "id": reminder.id,
            "order_id": reminder.order_id,
            "restaurant_id": reminder.restaurant_id,
            "message": reminder.message,
            "created_at": reminder.created_at,
        }
        for reminder in reminders
    ]
    return {"items": items, "count": len(items)}
