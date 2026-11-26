import math
import threading
import time
from collections import defaultdict, deque

from fastapi import Depends, HTTPException, status

from app.api.deps import get_current_user
from app.models.user import User


class SlidingWindowLimiter:
    """In-memory per-user limiter. Fine for one server process; use Redis if you run several."""

    def __init__(self, max_requests: int, window_seconds: int) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[int, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def hit(self, user_id: int) -> None:
        now = time.monotonic()
        with self._lock:
            hits = self._hits[user_id]
            while hits and now - hits[0] >= self.window_seconds:
                hits.popleft()
            if len(hits) >= self.max_requests:
                retry_after = int(self.window_seconds - (now - hits[0])) + 1
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Too many AI requests. Try again in {math.ceil(retry_after / 60)} minute(s).",
                    headers={"Retry-After": str(retry_after)},
                )
            hits.append(now)


def rate_limit(limiter: SlidingWindowLimiter):
    def dependency(current_user: User = Depends(get_current_user)) -> User:
        limiter.hit(current_user.id)
        return current_user

    return dependency
