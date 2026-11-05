"""Database session helpers.

Kept separate from the repository so a future migration to SQLAlchemy or
PostgreSQL has a clear seam.
"""

from __future__ import annotations

from app.db.repository import Database

__all__ = ["Database"]
