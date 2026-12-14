"""Authenticated, ownership-checked access to stored screenshots."""

from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse

from app.api.deps import get_current_user, get_database, owner_scope
from app.api.schemas.auth import UserSummary
from app.db.repository import Database

router = APIRouter(prefix="/uploads", tags=["uploads"])


@router.get("/{filename}")
def serve_upload(
    filename: str,
    request: Request,
    database: Database = Depends(get_database),
    user: UserSummary = Depends(get_current_user),
) -> FileResponse:
    # Reject traversal and anything that is not a generated upload name.
    if (
        not filename
        or filename != Path(filename).name
        or "/" in filename
        or "\\" in filename
        or filename.startswith(".")
    ):
        raise HTTPException(status_code=404, detail="Screenshot not found.")

    if not database.can_access_image(filename, owner_scope(user)):
        raise HTTPException(status_code=404, detail="Screenshot not found.")

    upload_dir: Path = request.app.state.upload_dir
    path = upload_dir / filename
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Screenshot not found.")

    return FileResponse(
        path,
        headers={"Cache-Control": "private, max-age=300"},
    )
