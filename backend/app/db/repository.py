"""SQLite persistence for audits, findings, and generated enrichments.

The MVP uses the standard-library sqlite3 driver with an explicit repository
class. Every operation opens a short-lived connection, which keeps the app
thread-safe without an ORM. Findings are stored relationally so per-finding
review state can be added later.
"""

from __future__ import annotations

import json
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator, TypeVar

from pydantic import BaseModel

from app.api.schemas.accessibility import AccessibilityAudit
from app.api.schemas.auth import UserRole, UserSummary
from app.api.schemas.audit import (
    AuditReport,
    AuditStatus,
    AuditSummary,
    DashboardSummary,
    InputType,
)
from app.api.schemas.chat import ChatMessage, ChatRole
from app.api.schemas.design import CodeSuggestion, RedesignSpec
from app.api.schemas.finding import CategoryId, Finding, ReviewStatus, Severity
from app.services.scoring import build_category_scores

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audits (
    id TEXT PRIMARY KEY,
    owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    input_type TEXT NOT NULL,
    status TEXT NOT NULL,
    score INTEGER NOT NULL,
    finding_count INTEGER NOT NULL,
    critical_count INTEGER NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    source_label TEXT NOT NULL,
    viewport TEXT NOT NULL,
    image_url TEXT NOT NULL,
    image_path TEXT NOT NULL,
    provider TEXT NOT NULL,
    prompt_version TEXT NOT NULL,
    accessibility TEXT,
    redesign TEXT
);

CREATE TABLE IF NOT EXISTS findings (
    id TEXT PRIMARY KEY,
    audit_id TEXT NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    severity TEXT NOT NULL,
    evidence TEXT NOT NULL,
    impact INTEGER NOT NULL,
    confidence INTEGER NOT NULL,
    reach INTEGER NOT NULL,
    recommendation TEXT NOT NULL,
    implementation TEXT,
    coordinates TEXT,
    limitations TEXT,
    priority INTEGER NOT NULL,
    review_status TEXT NOT NULL DEFAULT 'open',
    review_note TEXT,
    reviewed_at TEXT
);

CREATE TABLE IF NOT EXISTS code_suggestions (
    audit_id TEXT NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
    finding_id TEXT NOT NULL,
    payload TEXT NOT NULL,
    generated_at TEXT NOT NULL,
    PRIMARY KEY (audit_id, finding_id)
);

CREATE INDEX IF NOT EXISTS idx_audits_created_at ON audits(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_findings_audit_id ON findings(audit_id, position);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    audit_id TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_user_id
    ON chat_messages(user_id, created_at);
"""

ModelT = TypeVar("ModelT", bound=BaseModel)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _model_to_json(model: BaseModel) -> str:
    return model.model_dump_json(by_alias=True)


def _model_from_json(model_type: type[ModelT], raw: str) -> ModelT | None:
    if not raw:
        return None
    try:
        return model_type.model_validate_json(raw)
    except ValueError:
        return None


class Database:
    def __init__(self, path: Path) -> None:
        self.path = path

    @contextmanager
    def connect(self) -> Iterator[sqlite3.Connection]:
        connection = sqlite3.connect(self.path, timeout=15)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        try:
            yield connection
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def initialise(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as connection:
            connection.executescript(SCHEMA)
            # Older databases predate the enrichment columns; add them in place.
            columns = {
                row["name"] for row in connection.execute("PRAGMA table_info(audits)")
            }
            if "accessibility" not in columns:
                connection.execute("ALTER TABLE audits ADD COLUMN accessibility TEXT")
            if "redesign" not in columns:
                connection.execute("ALTER TABLE audits ADD COLUMN redesign TEXT")
            if "owner_id" not in columns:
                connection.execute("ALTER TABLE audits ADD COLUMN owner_id TEXT")
            connection.execute(
                "CREATE INDEX IF NOT EXISTS idx_audits_owner_id "
                "ON audits(owner_id, created_at DESC)"
            )

            finding_columns = {
                row["name"] for row in connection.execute("PRAGMA table_info(findings)")
            }
            if "review_status" not in finding_columns:
                connection.execute(
                    "ALTER TABLE findings ADD COLUMN review_status TEXT "
                    "NOT NULL DEFAULT 'open'"
                )
            if "review_note" not in finding_columns:
                connection.execute("ALTER TABLE findings ADD COLUMN review_note TEXT")
            if "reviewed_at" not in finding_columns:
                connection.execute("ALTER TABLE findings ADD COLUMN reviewed_at TEXT")

    def save_report(
        self,
        report: AuditReport,
        image_path: str,
        owner_id: str | None = None,
    ) -> None:
        with self.connect() as connection:
            connection.execute(
                """
                INSERT INTO audits (
                    id, owner_id, name, created_at, input_type, status, score,
                    finding_count, critical_count, summary, source_label,
                    viewport, image_url, image_path, provider, prompt_version,
                    accessibility
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    report.id,
                    owner_id,
                    report.name,
                    report.created_at,
                    report.input_type.value,
                    report.status.value,
                    report.score,
                    report.finding_count,
                    report.critical_count,
                    report.summary,
                    report.source_label,
                    report.viewport,
                    report.image_url,
                    image_path,
                    report.provider,
                    report.prompt_version,
                    _model_to_json(report.accessibility) if report.accessibility else None,
                ),
            )
            connection.executemany(
                """
                INSERT INTO findings (
                    id, audit_id, position, title, category, severity, evidence,
                    impact, confidence, reach, recommendation, implementation,
                    coordinates, limitations, priority
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        finding.id,
                        report.id,
                        position,
                        finding.title,
                        finding.category.value,
                        finding.severity.value,
                        finding.evidence,
                        finding.impact,
                        finding.confidence,
                        finding.reach,
                        finding.recommendation,
                        finding.implementation,
                        json.dumps(finding.coordinates.model_dump())
                        if finding.coordinates
                        else None,
                        finding.limitations,
                        finding.priority,
                    )
                    for position, finding in enumerate(report.findings)
                ],
            )

    def list_summaries(
        self, limit: int = 100, owner_id: str | None = None
    ) -> list[AuditSummary]:
        with self.connect() as connection:
            rows = connection.execute(
                """
                SELECT id, name, created_at, input_type, status, score,
                       finding_count, critical_count
                FROM audits
                WHERE (? IS NULL OR owner_id = ?)
                ORDER BY created_at DESC
                LIMIT ?
                """,
                (owner_id, owner_id, limit),
            ).fetchall()
        return [self._row_to_summary(row) for row in rows]

    def get_report(
        self, audit_id: str, owner_id: str | None = None
    ) -> AuditReport | None:
        with self.connect() as connection:
            row = connection.execute(
                "SELECT * FROM audits WHERE id = ? AND (? IS NULL OR owner_id = ?)",
                (audit_id, owner_id, owner_id),
            ).fetchone()
            if row is None:
                return None
            finding_rows = connection.execute(
                "SELECT * FROM findings WHERE audit_id = ? ORDER BY position ASC",
                (audit_id,),
            ).fetchall()
            suggestion_rows = connection.execute(
                "SELECT payload FROM code_suggestions WHERE audit_id = ? "
                "ORDER BY generated_at ASC",
                (audit_id,),
            ).fetchall()

        findings = [self._row_to_finding(row) for row in finding_rows]
        code_suggestions = [
            suggestion
            for suggestion in (
                _model_from_json(CodeSuggestion, suggestion_row["payload"])
                for suggestion_row in suggestion_rows
            )
            if suggestion is not None
        ]
        return AuditReport(
            id=row["id"],
            name=row["name"],
            created_at=row["created_at"],
            input_type=InputType(row["input_type"]),
            status=AuditStatus(row["status"]),
            score=row["score"],
            finding_count=row["finding_count"],
            critical_count=row["critical_count"],
            summary=row["summary"],
            source_label=row["source_label"],
            viewport=row["viewport"],
            image_url=row["image_url"],
            provider=row["provider"],
            prompt_version=row["prompt_version"],
            category_scores=build_category_scores(findings),
            findings=findings,
            accessibility=_model_from_json(AccessibilityAudit, row["accessibility"]),
            redesign=_model_from_json(RedesignSpec, row["redesign"]),
            code_suggestions=code_suggestions,
        )

    def get_image_filename(
        self, audit_id: str, owner_id: str | None = None
    ) -> str | None:
        with self.connect() as connection:
            row = connection.execute(
                "SELECT image_path FROM audits "
                "WHERE id = ? AND (? IS NULL OR owner_id = ?)",
                (audit_id, owner_id, owner_id),
            ).fetchone()
        return row["image_path"] if row else None

    def can_access_image(self, filename: str, owner_id: str | None = None) -> bool:
        """Whether this user may read an uploaded screenshot by file name."""
        with self.connect() as connection:
            row = connection.execute(
                "SELECT 1 FROM audits "
                "WHERE image_path = ? AND (? IS NULL OR owner_id = ?)",
                (filename, owner_id, owner_id),
            ).fetchone()
        return row is not None

    def save_redesign(self, audit_id: str, redesign: RedesignSpec) -> bool:
        with self.connect() as connection:
            cursor = connection.execute(
                "UPDATE audits SET redesign = ? WHERE id = ?",
                (_model_to_json(redesign), audit_id),
            )
        return cursor.rowcount > 0

    def save_code_suggestion(self, audit_id: str, suggestion: CodeSuggestion) -> bool:
        with self.connect() as connection:
            exists = connection.execute(
                "SELECT 1 FROM audits WHERE id = ?", (audit_id,)
            ).fetchone()
            if exists is None:
                return False
            connection.execute(
                """
                INSERT INTO code_suggestions (audit_id, finding_id, payload, generated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(audit_id, finding_id) DO UPDATE SET
                    payload = excluded.payload,
                    generated_at = excluded.generated_at
                """,
                (
                    audit_id,
                    suggestion.finding_id,
                    _model_to_json(suggestion),
                    suggestion.generated_at,
                ),
            )
        return True

    def update_finding_review(
        self,
        finding_id: str,
        status: ReviewStatus,
        note: str | None = None,
        *,
        update_note: bool = False,
        owner_id: str | None = None,
    ) -> Finding | None:
        """Update one finding's review state and return the stored finding.

        A status-only PATCH keeps the existing note; pass ``update_note=True``
        (with `note=None`) to clear it. When ``owner_id`` is set, the finding
        must belong to an audit owned by that user.
        """
        reviewed_at = _now_iso()
        with self.connect() as connection:
            cursor = connection.execute(
                """
                UPDATE findings AS f
                SET review_status = ?,
                    review_note = CASE WHEN ? THEN ? ELSE review_note END,
                    reviewed_at = ?
                WHERE f.id = ?
                  AND EXISTS (
                      SELECT 1 FROM audits a
                      WHERE a.id = f.audit_id
                        AND (? IS NULL OR a.owner_id = ?)
                  )
                """,
                (
                    status.value,
                    1 if update_note else 0,
                    note,
                    reviewed_at,
                    finding_id,
                    owner_id,
                    owner_id,
                ),
            )
            if cursor.rowcount == 0:
                return None
            row = connection.execute(
                "SELECT * FROM findings WHERE id = ?", (finding_id,)
            ).fetchone()
        return self._row_to_finding(row) if row is not None else None

    def dashboard_summary(self, owner_id: str | None = None) -> DashboardSummary:
        with self.connect() as connection:
            audit_row = connection.execute(
                """
                SELECT
                    COUNT(*) AS total_audits,
                    COALESCE(ROUND(AVG(CASE WHEN status = 'completed' THEN score END)), 0)
                        AS average_score
                FROM audits
                WHERE (? IS NULL OR owner_id = ?)
                """,
                (owner_id, owner_id),
            ).fetchone()
            finding_row = connection.execute(
                """
                SELECT
                    COALESCE(SUM(
                        CASE WHEN f.review_status NOT IN ('resolved', 'ignored')
                        THEN 1 ELSE 0 END
                    ), 0) AS open_findings,
                    COALESCE(SUM(
                        CASE WHEN f.review_status NOT IN ('resolved', 'ignored')
                        AND f.severity = 'Critical' THEN 1 ELSE 0 END
                    ), 0) AS critical_findings
                FROM findings f
                JOIN audits a ON a.id = f.audit_id
                WHERE (? IS NULL OR a.owner_id = ?)
                """,
                (owner_id, owner_id),
            ).fetchone()

        return DashboardSummary(
            total_audits=int(audit_row["total_audits"]),
            average_score=int(audit_row["average_score"]),
            open_findings=int(finding_row["open_findings"]),
            critical_findings=int(finding_row["critical_findings"]),
        )

    def delete_report(self, audit_id: str, owner_id: str | None = None) -> str | None:
        """Delete the audit and return its stored image filename, if any."""
        with self.connect() as connection:
            row = connection.execute(
                "SELECT image_path FROM audits "
                "WHERE id = ? AND (? IS NULL OR owner_id = ?)",
                (audit_id, owner_id, owner_id),
            ).fetchone()
            if row is None:
                return None
            connection.execute("DELETE FROM audits WHERE id = ?", (audit_id,))
        return row["image_path"]

    def count(self, owner_id: str | None = None) -> int:
        with self.connect() as connection:
            row = connection.execute(
                "SELECT COUNT(*) AS count FROM audits WHERE (? IS NULL OR owner_id = ?)",
                (owner_id, owner_id),
            ).fetchone()
        return int(row["count"])

    # ------------------------------------------------------------------
    # Users and sessions
    # ------------------------------------------------------------------

    def count_users(self) -> int:
        with self.connect() as connection:
            row = connection.execute("SELECT COUNT(*) AS count FROM users").fetchone()
        return int(row["count"])

    def count_admins(self) -> int:
        with self.connect() as connection:
            row = connection.execute(
                "SELECT COUNT(*) AS count FROM users WHERE role = ?",
                (UserRole.ADMIN.value,),
            ).fetchone()
        return int(row["count"])

    def get_user(self, user_id: str) -> UserSummary | None:
        with self.connect() as connection:
            row = connection.execute(
                "SELECT * FROM users WHERE id = ?", (user_id,)
            ).fetchone()
        return self._row_to_user(row) if row is not None else None

    def get_user_by_email(self, email: str) -> tuple[UserSummary, str] | None:
        """Return the public user plus the stored password hash."""
        with self.connect() as connection:
            row = connection.execute(
                "SELECT * FROM users WHERE email = ?", (email,)
            ).fetchone()
        if row is None:
            return None
        return self._row_to_user(row), row["password_hash"]

    def get_user_by_session(self, token_hash: str) -> UserSummary | None:
        with self.connect() as connection:
            row = connection.execute(
                """
                SELECT u.*
                FROM sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.token_hash = ? AND s.expires_at > ?
                """,
                (token_hash, _now_iso()),
            ).fetchone()
        return self._row_to_user(row) if row is not None else None

    def list_users(self) -> list[UserSummary]:
        with self.connect() as connection:
            rows = connection.execute(
                "SELECT * FROM users ORDER BY created_at ASC"
            ).fetchall()
        return [self._row_to_user(row) for row in rows]

    def create_user(
        self,
        *,
        email: str,
        display_name: str,
        password_hash: str,
        role: UserRole,
        created_at: str | None = None,
    ) -> UserSummary:
        user_id = f"usr-{secrets.token_hex(6)}"
        created = created_at or _now_iso()
        with self.connect() as connection:
            connection.execute(
                """
                INSERT INTO users (id, email, display_name, password_hash, role, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (user_id, email, display_name, password_hash, role.value, created),
            )
        return UserSummary(
            id=user_id,
            email=email,
            display_name=display_name,
            role=role,
            created_at=created,
        )

    def update_user(
        self,
        user_id: str,
        *,
        display_name: str | None = None,
        role: UserRole | None = None,
        password_hash: str | None = None,
    ) -> UserSummary | None:
        assignments: list[str] = []
        values: list[object] = []
        if display_name is not None:
            assignments.append("display_name = ?")
            values.append(display_name)
        if role is not None:
            assignments.append("role = ?")
            values.append(role.value)
        if password_hash is not None:
            assignments.append("password_hash = ?")
            values.append(password_hash)
        if not assignments:
            return self.get_user(user_id)

        values.append(user_id)
        with self.connect() as connection:
            cursor = connection.execute(
                f"UPDATE users SET {', '.join(assignments)} WHERE id = ?",
                tuple(values),
            )
            if cursor.rowcount == 0:
                return None
            row = connection.execute(
                "SELECT * FROM users WHERE id = ?", (user_id,)
            ).fetchone()
        return self._row_to_user(row) if row is not None else None

    def first_admin(self, exclude_id: str | None = None) -> UserSummary | None:
        with self.connect() as connection:
            row = connection.execute(
                """
                SELECT * FROM users
                WHERE role = ? AND (? IS NULL OR id != ?)
                ORDER BY created_at ASC
                LIMIT 1
                """,
                (UserRole.ADMIN.value, exclude_id, exclude_id),
            ).fetchone()
        return self._row_to_user(row) if row is not None else None

    def delete_user(self, user_id: str, reassign_to: str | None) -> bool:
        with self.connect() as connection:
            exists = connection.execute(
                "SELECT 1 FROM users WHERE id = ?", (user_id,)
            ).fetchone()
            if exists is None:
                return False
            if reassign_to is not None:
                connection.execute(
                    "UPDATE audits SET owner_id = ? WHERE owner_id = ?",
                    (reassign_to, user_id),
                )
            else:
                connection.execute(
                    "UPDATE audits SET owner_id = NULL WHERE owner_id = ?", (user_id,)
                )
            connection.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
            connection.execute("DELETE FROM users WHERE id = ?", (user_id,))
        return True

    def create_session(
        self, *, token_hash: str, user_id: str, expires_at: str
    ) -> None:
        with self.connect() as connection:
            # Opportunistic cleanup keeps the table from growing with dead rows.
            connection.execute(
                "DELETE FROM sessions WHERE expires_at <= ?", (_now_iso(),)
            )
            connection.execute(
                """
                INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
                VALUES (?, ?, ?, ?)
                """,
                (token_hash, user_id, _now_iso(), expires_at),
            )

    def delete_session(self, token_hash: str) -> None:
        with self.connect() as connection:
            connection.execute(
                "DELETE FROM sessions WHERE token_hash = ?", (token_hash,)
            )

    def delete_sessions_for_user(
        self, user_id: str, *, except_token_hash: str | None = None
    ) -> None:
        with self.connect() as connection:
            if except_token_hash is None:
                connection.execute(
                    "DELETE FROM sessions WHERE user_id = ?", (user_id,)
                )
            else:
                connection.execute(
                    "DELETE FROM sessions WHERE user_id = ? AND token_hash != ?",
                    (user_id, except_token_hash),
                )

    def claim_orphan_audits(self, owner_id: str) -> int:
        """Assign pre-authentication audits to the first workspace admin."""
        with self.connect() as connection:
            cursor = connection.execute(
                "UPDATE audits SET owner_id = ? WHERE owner_id IS NULL", (owner_id,)
            )
        return cursor.rowcount

    # ------------------------------------------------------------------
    # Assistant conversation (always scoped to one account)
    # ------------------------------------------------------------------

    def list_chat_messages(
        self, user_id: str, *, limit: int = 200
    ) -> list[ChatMessage]:
        with self.connect() as connection:
            rows = connection.execute(
                """
                SELECT * FROM (
                    SELECT rowid AS seq, * FROM chat_messages
                    WHERE user_id = ?
                    ORDER BY rowid DESC
                    LIMIT ?
                ) ORDER BY seq ASC
                """,
                (user_id, limit),
            ).fetchall()
        return [self._row_to_chat_message(row) for row in rows]

    def append_chat_message(
        self,
        *,
        user_id: str,
        role: ChatRole,
        content: str,
        audit_id: str | None = None,
    ) -> ChatMessage:
        message_id = f"msg-{secrets.token_hex(8)}"
        created = _now_iso()
        with self.connect() as connection:
            connection.execute(
                """
                INSERT INTO chat_messages (id, user_id, role, content, audit_id, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (message_id, user_id, role.value, content, audit_id, created),
            )
        return ChatMessage(
            id=message_id,
            role=role,
            content=content,
            created_at=created,
            audit_id=audit_id,
        )

    def clear_chat_messages(self, user_id: str) -> int:
        with self.connect() as connection:
            cursor = connection.execute(
                "DELETE FROM chat_messages WHERE user_id = ?", (user_id,)
            )
        return cursor.rowcount

    @staticmethod
    def _row_to_chat_message(row: sqlite3.Row) -> ChatMessage:
        return ChatMessage(
            id=row["id"],
            role=ChatRole(row["role"]),
            content=row["content"],
            created_at=row["created_at"],
            audit_id=row["audit_id"],
        )

    @staticmethod
    def _row_to_user(row: sqlite3.Row) -> UserSummary:
        return UserSummary(
            id=row["id"],
            email=row["email"],
            display_name=row["display_name"],
            role=UserRole(row["role"]),
            created_at=row["created_at"],
        )

    @staticmethod
    def _row_to_summary(row: sqlite3.Row) -> AuditSummary:
        return AuditSummary(
            id=row["id"],
            name=row["name"],
            created_at=row["created_at"],
            input_type=InputType(row["input_type"]),
            status=AuditStatus(row["status"]),
            score=row["score"],
            finding_count=row["finding_count"],
            critical_count=row["critical_count"],
        )

    @staticmethod
    def _row_to_finding(row: sqlite3.Row) -> Finding:
        coordinates = json.loads(row["coordinates"]) if row["coordinates"] else None
        return Finding(
            id=row["id"],
            title=row["title"],
            category=CategoryId(row["category"]),
            severity=Severity(row["severity"]),
            evidence=row["evidence"],
            impact=row["impact"],
            confidence=row["confidence"],
            reach=row["reach"],
            recommendation=row["recommendation"],
            implementation=row["implementation"],
            coordinates=coordinates,
            limitations=row["limitations"],
            priority=row["priority"],
            review_status=ReviewStatus(row["review_status"] or ReviewStatus.OPEN.value),
            review_note=row["review_note"],
            reviewed_at=row["reviewed_at"],
        )
