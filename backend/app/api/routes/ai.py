from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.core.config import get_settings
from app.core.rate_limit import SlidingWindowLimiter, rate_limit
from app.db.session import get_db
from app.models.user import User
from app.schemas.ai import AIInsightRequest, AIInsightResponse
from app.services.ai_service import generate_order_insight

router = APIRouter(prefix="/ai", tags=["ai"])

ai_limiter = SlidingWindowLimiter(max_requests=get_settings().ai_requests_per_hour, window_seconds=3600)


@router.post("/orders/insights", response_model=AIInsightResponse)
def order_insights(
    payload: AIInsightRequest,
    db: Session = Depends(get_db),
    customer: User = Depends(require_role("CUSTOMER")),
    _limited: User = Depends(rate_limit(ai_limiter)),
):
    answer, count = generate_order_insight(db, customer, payload.prompt_type, payload.question)
    return AIInsightResponse(prompt_type=payload.prompt_type, answer=answer, orders_considered=count)
