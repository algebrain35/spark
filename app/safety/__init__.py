"""
Safety module: owns blocks and reports. Block, report and unmatch (SAF-1 to SAF-3)
and account deletion (D9) are its endpoints; other modules only call is_blocked.
"""

from app.safety.routes import router
from app.safety.service import is_blocked

__all__ = ["router", "is_blocked"]
