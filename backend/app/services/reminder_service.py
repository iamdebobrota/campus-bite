from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.enums import OrderStatus
from app.models.order import Order
from app.models.reminder import AdminReminderLog
from app.utils.datetime import utc_now


REMINDER_THRESHOLD_MINUTES = 15


def run_reminder_scan(db: Session, restaurant_id: int) -> list[AdminReminderLog]:
    """Create at most one reminder per stale order, then return the restaurant's reminders."""
    cutoff = utc_now() - timedelta(minutes=REMINDER_THRESHOLD_MINUTES)
    already_reminded = select(AdminReminderLog.order_id)
    stale_orders = db.scalars(
        select(Order).where(
            Order.restaurant_id == restaurant_id,
            Order.status.in_([OrderStatus.PLACED, OrderStatus.ACCEPTED]),
            Order.updated_at <= cutoff,
            Order.id.not_in(already_reminded),
        )
    ).all()

    for order in stale_orders:
        db.add(AdminReminderLog(
            order_id=order.id,
            restaurant_id=order.restaurant_id,
            message=(
                f"Order #{order.id} has been {order.status.value} "
                f"for more than {REMINDER_THRESHOLD_MINUTES} minutes."
            ),
        ))
    if stale_orders:
        db.commit()

    return db.scalars(
        select(AdminReminderLog)
        .where(AdminReminderLog.restaurant_id == restaurant_id)
        .order_by(AdminReminderLog.created_at.desc())
    ).all()
