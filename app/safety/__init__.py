"""Safety module owns blocks and reports, so block and report are its endpoints along with unmatch and account deletion"""
from app.safety.routes import router
from app.safety.service import is_blocked
__all__ = ["router", "is_blocked"]

