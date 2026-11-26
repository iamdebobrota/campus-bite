from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.db.session import get_db
from app.models.order import Order
from app.models.user import User
from app.schemas.order import OrderResponse, StatusUpdateRequest
from app.services.order_service import get_order_or_404, transition_order

router = APIRouter(prefix="/delivery", tags=["delivery"])


@router.get("/orders", response_model=list[OrderResponse])
def list_assigned_orders(
    db: Session = Depends(get_db),
    partner: User = Depends(require_role("DELIVERY")),
):
    return db.scalars(
        select(Order)
        .where(Order.delivery_partner_id == partner.id)
        .order_by(Order.id.desc())
    ).all()


@router.patch("/orders/{order_id}/status", response_model=OrderResponse)
def update_delivery_status(
    order_id: int,
    payload: StatusUpdateRequest,
    db: Session = Depends(get_db),
    partner: User = Depends(require_role("DELIVERY")),
):
    order = get_order_or_404(db, order_id)
    if order.delivery_partner_id != partner.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This order is not assigned to you")
    return transition_order(db, order, payload.status, partner)
