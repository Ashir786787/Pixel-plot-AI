"""Admin-only local user management."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response

from app.api.deps import get_database, require_admin
from app.api.schemas.auth import (
    UserCreateRequest,
    UserRole,
    UserSummary,
    UserUpdateRequest,
)
from app.db.repository import Database
from app.services.auth import hash_password

router = APIRouter(prefix="/admin/users", tags=["users"])


def _display_name(value: str, email: str) -> str:
    name = value.strip()
    if name:
        return name
    return email.split("@", 1)[0].replace(".", " ").title() or "Workspace member"


@router.get("", response_model=list[UserSummary])
def list_users(
    _: UserSummary = Depends(require_admin),
    database: Database = Depends(get_database),
) -> list[UserSummary]:
    return database.list_users()


@router.post("", response_model=UserSummary, status_code=201)
def create_user(
    payload: UserCreateRequest,
    admin: UserSummary = Depends(require_admin),
    database: Database = Depends(get_database),
) -> UserSummary:
    del admin
    if database.get_user_by_email(payload.email) is not None:
        raise HTTPException(
            status_code=409, detail="An account with this email already exists."
        )
    return database.create_user(
        email=payload.email,
        display_name=_display_name(payload.display_name, payload.email),
        password_hash=hash_password(payload.password),
        role=payload.role,
    )


@router.patch("/{user_id}", response_model=UserSummary)
def update_user(
    user_id: str,
    payload: UserUpdateRequest,
    admin: UserSummary = Depends(require_admin),
    database: Database = Depends(get_database),
) -> UserSummary:
    target = database.get_user(user_id)
    if target is None:
        raise HTTPException(status_code=404, detail="User not found.")

    if target.id == admin.id and payload.role is not None and payload.role != target.role:
        raise HTTPException(
            status_code=400, detail="You cannot change your own role."
        )

    if (
        target.role == UserRole.ADMIN
        and payload.role is not None
        and payload.role != UserRole.ADMIN
        and database.count_admins() <= 1
    ):
        raise HTTPException(
            status_code=409,
            detail="The workspace needs at least one admin account.",
        )

    updated = database.update_user(
        user_id,
        display_name=payload.display_name,
        role=payload.role,
        password_hash=hash_password(payload.password) if payload.password else None,
    )
    if updated is None:
        raise HTTPException(status_code=404, detail="User not found.")
    if payload.password:
        # Force the affected user to sign in again with the new password.
        database.delete_sessions_for_user(user_id)
    return updated


@router.delete("/{user_id}", status_code=204)
def delete_user(
    user_id: str,
    admin: UserSummary = Depends(require_admin),
    database: Database = Depends(get_database),
) -> Response:
    target = database.get_user(user_id)
    if target is None:
        raise HTTPException(status_code=404, detail="User not found.")
    if target.id == admin.id:
        raise HTTPException(
            status_code=400,
            detail="Use your own account settings to delete your account.",
        )
    if target.role == UserRole.ADMIN and database.count_admins() <= 1:
        raise HTTPException(
            status_code=409,
            detail="The workspace needs at least one admin account.",
        )

    # Keep the departing user's analyses in the workspace by transferring them
    # to the admin performing the deletion.
    database.delete_user(user_id, admin.id)
    return Response(status_code=204)
