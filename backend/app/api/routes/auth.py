"""Local workspace setup, login, profile, and account lifecycle."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from app.api.deps import (
    clear_session_cookie,
    get_current_user,
    get_database,
    get_optional_user,
    get_settings,
    issue_session,
)
from app.api.schemas.auth import (
    AuthSession,
    AuthStatus,
    ChangePasswordRequest,
    DeleteAccountRequest,
    LoginRequest,
    SetupRequest,
    SignupRequest,
    UserRole,
    UserSummary,
)
from app.core.config import Settings
from app.db.repository import Database
from app.services.auth import (
    SESSION_COOKIE,
    hash_password,
    hash_session_token,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _display_name(value: str, email: str) -> str:
    name = value.strip()
    if name:
        return name
    return email.split("@", 1)[0].replace(".", " ").title() or "Workspace member"


@router.get("/status", response_model=AuthStatus)
def auth_status(
    settings: Settings = Depends(get_settings),
    database: Database = Depends(get_database),
    user: UserSummary | None = Depends(get_optional_user),
) -> AuthStatus:
    setup_required = database.count_users() == 0
    return AuthStatus(
        setup_required=setup_required,
        authenticated=user is not None,
        signup_enabled=settings.allow_signup and not setup_required,
        user=user,
    )


@router.post("/setup", response_model=AuthSession, status_code=201)
def setup_workspace(
    payload: SetupRequest,
    response: Response,
    settings: Settings = Depends(get_settings),
    database: Database = Depends(get_database),
) -> AuthSession:
    if database.count_users() > 0:
        raise HTTPException(
            status_code=409,
            detail="Workspace setup is already complete. Sign in instead.",
        )

    user = database.create_user(
        email=payload.email,
        display_name=_display_name(payload.display_name, payload.email),
        password_hash=hash_password(payload.password),
        role=UserRole.ADMIN,
    )
    database.claim_orphan_audits(user.id)
    expires_at = issue_session(
        response, database, user_id=user.id, settings=settings
    )
    return AuthSession(user=user, expires_at=expires_at)


@router.post("/signup", response_model=AuthSession, status_code=201)
def signup(
    payload: SignupRequest,
    response: Response,
    settings: Settings = Depends(get_settings),
    database: Database = Depends(get_database),
) -> AuthSession:
    """Create a member account through the public signup page.

    The first account on a server is still created through first-run setup and
    becomes the admin. Signup is disabled before setup and when the deployment
    sets ``ALLOW_SIGNUP=false``.
    """
    if database.count_users() == 0:
        raise HTTPException(
            status_code=409,
            detail="Finish workspace setup before creating member accounts.",
        )
    if not settings.allow_signup:
        raise HTTPException(
            status_code=403,
            detail="Self-service signup is disabled. Ask a workspace admin for an account.",
        )
    if database.get_user_by_email(payload.email) is not None:
        raise HTTPException(
            status_code=409, detail="An account with this email already exists."
        )

    user = database.create_user(
        email=payload.email,
        display_name=_display_name(payload.display_name, payload.email),
        password_hash=hash_password(payload.password),
        role=UserRole.MEMBER,
    )
    expires_at = issue_session(
        response, database, user_id=user.id, settings=settings
    )
    return AuthSession(user=user, expires_at=expires_at)


@router.post("/login", response_model=AuthSession)
def login(
    payload: LoginRequest,
    response: Response,
    settings: Settings = Depends(get_settings),
    database: Database = Depends(get_database),
) -> AuthSession:
    record = database.get_user_by_email(payload.email)
    if record is None or not verify_password(payload.password, record[1]):
        raise HTTPException(status_code=401, detail="Email or password is incorrect.")
    user = record[0]
    expires_at = issue_session(
        response, database, user_id=user.id, settings=settings
    )
    return AuthSession(user=user, expires_at=expires_at)


@router.post("/logout", status_code=204)
def logout(
    request: Request,
    response: Response,
    database: Database = Depends(get_database),
) -> Response:
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        database.delete_session(hash_session_token(token))
    clear_session_cookie(response)
    return Response(status_code=204)


@router.get("/me", response_model=UserSummary)
def current_user(user: UserSummary = Depends(get_current_user)) -> UserSummary:
    return user


@router.post("/password", response_model=UserSummary)
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    database: Database = Depends(get_database),
    user: UserSummary = Depends(get_current_user),
) -> UserSummary:
    record = database.get_user_by_email(user.email)
    if record is None or not verify_password(payload.current_password, record[1]):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=400,
            detail="Choose a new password that differs from the current one.",
        )

    updated = database.update_user(
        user.id, password_hash=hash_password(payload.new_password)
    )
    if updated is None:
        raise HTTPException(status_code=404, detail="Account not found.")

    # Keep the browser that changed the password signed in, but revoke every
    # other session so a stolen cookie stops working.
    token = request.cookies.get(SESSION_COOKIE)
    database.delete_sessions_for_user(
        user.id,
        except_token_hash=hash_session_token(token) if token else None,
    )
    return updated


@router.delete("/account", status_code=204)
def delete_account(
    payload: DeleteAccountRequest,
    response: Response,
    database: Database = Depends(get_database),
    user: UserSummary = Depends(get_current_user),
) -> Response:
    record = database.get_user_by_email(user.email)
    if record is None or not verify_password(payload.password, record[1]):
        raise HTTPException(status_code=400, detail="Password is incorrect.")

    if user.role == UserRole.ADMIN:
        if database.count_admins() <= 1:
            raise HTTPException(
                status_code=409,
                detail=(
                    "This is the only admin account. Add another admin before "
                    "deleting it."
                ),
            )
        successor = database.first_admin(exclude_id=user.id)
    else:
        successor = database.first_admin()

    database.delete_user(user.id, successor.id if successor else None)
    clear_session_cookie(response)
    return Response(status_code=204)
