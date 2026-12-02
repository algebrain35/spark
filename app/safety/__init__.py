"""
Safety module: owns blocks and reports. Only the check other modules need exists so far;
block, report and unmatch endpoints (SAF-1 to SAF-3) are still to be built.
"""

from app.safety.service import is_blocked

__all__ = ["is_blocked"]
