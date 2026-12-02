"""Swipes module: other modules call these service functions, never the tables."""

from app.swipes.routes import router
from app.swipes.service import get_active_partner, publish_match_unmatched

__all__ = ["router", "get_active_partner", "publish_match_unmatched"]
