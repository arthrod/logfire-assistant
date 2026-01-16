from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import settings


def get_default_rate_limit() -> str:
    """Get default rate limit string from settings.

    Returns a rate limit string like "100/minute" or "60/second".
    """
    requests = settings.RATE_LIMIT_REQUESTS
    period = settings.RATE_LIMIT_PERIOD

    # Convert period to a human-readable format
    period_map = {
        60: "minute",
        3600: "hour",
        86400: "day",
    }

    if period in period_map:
        return f"{requests}/{period_map[period]}"
    # For custom periods, use "per X seconds"
    return f"{requests}/{period} seconds"


limiter = Limiter(
    key_func=get_remote_address,
    default_limits=[get_default_rate_limit()],
)
