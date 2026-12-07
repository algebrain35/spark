"""Swipes module: other modules call these service functions, never the tables."""

from app.swipes.routes import router
from app.swipes.service import end_match, get_active_partner, list_matches, publish_match_unmatched

__all__ = ["router", "end_match", "get_active_partner", "list_matches", "publish_match_unmatched"]
