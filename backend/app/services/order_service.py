from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.enums import LedgerEntryType, OrderStatus, PaymentStatus, UserRole
from app.models.order import Order
from app.models.payment import PaymentLedger
from app.models.user import User


PAYMENT_NOTE = "Dummy payment – no gateway"

VALID_TRANSITIONS = {
    OrderStatus.PLACED: {
        OrderStatus.ACCEPTED: UserRole.OWNER,
        OrderStatus.CANCELLED: UserRole.CUSTOMER,
    },
    OrderStatus.ACCEPTED: {
        OrderStatus.PREPARING: UserRole.OWNER,
        OrderStatus.CANCELLED: UserRole.OWNER,
    },
    OrderStatus.PREPARING: {
        OrderStatus.READY: UserRole.OWNER,
        OrderStatus.CANCELLED: UserRole.OWNER,
    },
    OrderStatus.READY: {
        OrderStatus.ASSIGNED: UserRole.OWNER,
        OrderStatus.CANCELLED: UserRole.OWNER,
    },
    OrderStatus.ASSIGNED: {
        OrderStatus.OUT_FOR_DELIVERY: UserRole.DELIVERY,
        OrderStatus.CANCELLED: UserRole.OWNER,
    },
    OrderStatus.OUT_FOR_DELIVERY: {
        OrderStatus.DELIVERED: UserRole.DELIVERY,
    },
}


class InvalidTransitionError(ValueError):
    pass


def get_order_or_404(db: Session, order_id: int) -> Order:
    order = db.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return order


def assert_order_transition(order: Order, next_status: OrderStatus, actor: User) -> None:
    allowed = VALID_TRANSITIONS.get(order.status, {})
    responsible_role = allowed.get(next_status)

    if responsible_role is None:
        raise InvalidTransitionError(
            f"Order cannot transition from {order.status.value} to {next_status.value}"
        )
    if actor.role != responsible_role:
        raise InvalidTransitionError(
            f"{responsible_role.value} role is responsible for this transition"
        )

    if next_status == OrderStatus.ASSIGNED and order.delivery_partner_id is None:
        raise InvalidTransitionError("A delivery partner must be assigned")

    if next_status in (OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED):
        if order.delivery_partner_id != actor.id:
            raise InvalidTransitionError("This order is not assigned to the delivery partner")

    if actor.role == UserRole.CUSTOMER and order.customer_id != actor.id:
        raise InvalidTransitionError("This order belongs to another customer")

    if actor.role == UserRole.OWNER and order.restaurant_id != actor.restaurant_id:
        raise InvalidTransitionError("This order belongs to another restaurant")


def add_ledger_entry(db: Session, order: Order, entry_type: LedgerEntryType, note: str, user: User) -> None:
    db.add(PaymentLedger(
        order_id=order.id,
        entry_type=entry_type,
        amount_inr=order.subtotal_inr,
        note=note,
        created_by_user_id=user.id,
    ))


def refund_in_full(db: Session, order: Order, note: str, user: User) -> None:
    # Dummy refund: pending and refunded happen in the same transaction.
    order.payment_status = PaymentStatus.REFUND_PENDING
    add_ledger_entry(db, order, LedgerEntryType.REFUND_CREDIT, note, user)
    order.payment_status = PaymentStatus.REFUNDED


def transition_order(
    db: Session,
    order: Order,
    next_status: OrderStatus,
    actor: User,
) -> Order:
    try:
        assert_order_transition(order, next_status, actor)
    except InvalidTransitionError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))

    order.status = next_status
    if next_status == OrderStatus.CANCELLED:
        refund_in_full(db, order, f"Refund for cancelled order #{order.id}", actor)
    db.commit()
    db.refresh(order)
    return order
