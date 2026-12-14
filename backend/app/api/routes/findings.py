"""Per-finding review and resolution state."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_current_user, get_database, owner_scope
from app.api.schemas.auth import UserSummary
from app.api.schemas.finding import Finding, FindingReviewUpdate
from app.db.repository import Database

router = APIRouter(prefix="/findings", tags=["findings"])


@router.patch("/{finding_id}", response_model=Finding, response_model_exclude_none=True)
def update_finding_review(
    finding_id: str,
    payload: FindingReviewUpdate,
    database: Database = Depends(get_database),
    user: UserSummary = Depends(get_current_user),
) -> Finding:
    note_provided = "note" in payload.model_fields_set
    finding = database.update_finding_review(
        finding_id,
        payload.status,
        (payload.note or None) if note_provided else None,
        update_note=note_provided,
        owner_id=owner_scope(user),
    )
    if finding is None:
        raise HTTPException(status_code=404, detail="Finding not found.")
    return finding
