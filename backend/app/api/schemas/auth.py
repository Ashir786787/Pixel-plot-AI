"""Contracts for local accounts, sessions, and the admin user portal."""

from __future__ import annotations

from enum import Enum

from pydantic import Field, field_validator

from app.api.schemas.finding import ApiModel
from app.services.auth import (
    AuthValidationError,
    normalise_email,
    validate_email,
    validate_password,
)


class UserRole(str, Enum):
    ADMIN = "admin"
    MEMBER = "member"


class UserSummary(ApiModel):
    id: str
    email: str
    display_name: str
    role: UserRole
    created_at: str


class AuthStatus(ApiModel):
    setup_required: bool
    authenticated: bool
    signup_enabled: bool = False
    user: UserSummary | None = None


class AuthSession(ApiModel):
    user: UserSummary
    expires_at: str


class SetupRequest(ApiModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=200)
    display_name: str = Field(default="Workspace admin", max_length=80)

    @field_validator("email")
    @classmethod
    def _email(cls, value: str) -> str:
        try:
            return validate_email(value)
        except AuthValidationError as exc:
            raise ValueError(exc.message) from exc

    @field_validator("password")
    @classmethod
    def _password(cls, value: str) -> str:
        try:
            return validate_password(value)
        except AuthValidationError as exc:
            raise ValueError(exc.message) from exc


class SignupRequest(SetupRequest):
    """Self-service registration for a workspace member account."""

    display_name: str = Field(default="", max_length=80)


class LoginRequest(ApiModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=200)

    @field_validator("email")
    @classmethod
    def _email(cls, value: str) -> str:
        return normalise_email(value)


class UserCreateRequest(ApiModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=200)
    display_name: str = Field(default="", max_length=80)
    role: UserRole = UserRole.MEMBER

    @field_validator("email")
    @classmethod
    def _email(cls, value: str) -> str:
        try:
            return validate_email(value)
        except AuthValidationError as exc:
            raise ValueError(exc.message) from exc

    @field_validator("password")
    @classmethod
    def _password(cls, value: str) -> str:
        try:
            return validate_password(value)
        except AuthValidationError as exc:
            raise ValueError(exc.message) from exc


class UserUpdateRequest(ApiModel):
    display_name: str | None = Field(default=None, max_length=80)
    role: UserRole | None = None
    password: str | None = Field(default=None, min_length=8, max_length=200)

    @field_validator("password")
    @classmethod
    def _password(cls, value: str | None) -> str | None:
        if value is None:
            return None
        try:
            return validate_password(value)
        except AuthValidationError as exc:
            raise ValueError(exc.message) from exc


class ChangePasswordRequest(ApiModel):
    current_password: str = Field(min_length=1, max_length=200)
    new_password: str = Field(min_length=8, max_length=200)

    @field_validator("new_password")
    @classmethod
    def _password(cls, value: str) -> str:
        try:
            return validate_password(value)
        except AuthValidationError as exc:
            raise ValueError(exc.message) from exc


class DeleteAccountRequest(ApiModel):
    password: str = Field(min_length=1, max_length=200)
