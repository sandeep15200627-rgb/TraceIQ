from collections import defaultdict, deque
from threading import Lock
from time import monotonic

from fastapi import HTTPException, Request

_requests: dict[str, deque[float]] = defaultdict(deque)
_lock = Lock()


def enforce_rate_limit(request: Request, scope: str, *, maximum: int, window_seconds: int) -> None:
    """Small single-process guard for local/single-worker deployments.

    A production multi-worker deployment should also enforce limits at its shared edge.
    """
    host = request.client.host if request.client else "unknown"
    key = f"{host}:{scope}"
    now = monotonic()
    with _lock:
        bucket = _requests[key]
        while bucket and now - bucket[0] >= window_seconds:
            bucket.popleft()
        if len(bucket) >= maximum:
            retry = max(1, int(window_seconds - (now - bucket[0])))
            raise HTTPException(
                status_code=429,
                detail="Too many requests. Try again shortly.",
                headers={"Retry-After": str(retry)},
            )
        bucket.append(now)
