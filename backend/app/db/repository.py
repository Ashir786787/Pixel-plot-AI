"""SQLite persistence for audits, findings, and generated enrichments.

The MVP uses the standard-library sqlite3 driver with an explicit repository
class. Every operation opens a short-lived connection, which keeps the app
thread-safe without an ORM. Findings are stored relationally so per-finding
review state can be added later.
"""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator, TypeVar

from pydantic import BaseModel

from app.api.schemas.accessibility import AccessibilityAudit
from app.api.schemas.audit import (
    AuditReport,
    AuditStatus,
    AuditSummary,
    DashboardSummary,
    InputType,
)
from app.api.schemas.design import CodeSuggestion, RedesignSpec
from app.api.schemas.finding import CategoryId, Finding, ReviewStatus, Severity
from app.services.scoring import build_category_scores

SCHEMA = """
CREATE TABLE IF NOT EXISTS audits (
    id TEXT PRIMARY KEY,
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

    def save_report(self, report: AuditReport, image_path: str) -> None:
        with self.connect() as connection:
            connection.execute(
                """
                INSERT INTO audits (
                    id, name, created_at, input_type, status, score,
                    finding_count, critical_count, summary, source_label,
                    viewport, image_url, image_path, provider, prompt_version,
                    accessibility
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    report.id,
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

    def list_summaries(self, limit: int = 100) -> list[AuditSummary]:
        with self.connect() as connection:
            rows = connection.execute(
                """
                SELECT id, name, created_at, input_type, status, score,
                       finding_count, critical_count
                FROM audits
                ORDER BY created_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        return [self._row_to_summary(row) for row in rows]

    def get_report(self, audit_id: str) -> AuditReport | None:
        with self.connect() as connection:
            row = connection.execute(
                "SELECT * FROM audits WHERE id = ?", (audit_id,)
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

    def get_image_filename(self, audit_id: str) -> str | None:
        with self.connect() as connection:
            row = connection.execute(
                "SELECT image_path FROM audits WHERE id = ?", (audit_id,)
            ).fetchone()
        return row["image_path"] if row else None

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
    ) -> Finding | None:
        """Update one finding's review state and return the stored finding.

        A status-only PATCH keeps the existing note; pass ``update_note=True``
        (with `note=None`) to clear it.
        """
        reviewed_at = _now_iso()
        with self.connect() as connection:
            cursor = connection.execute(
                """
                UPDATE findings
                SET review_status = ?,
                    review_note = CASE WHEN ? THEN ? ELSE review_note END,
                    reviewed_at = ?
                WHERE id = ?
                """,
                (status.value, 1 if update_note else 0, note, reviewed_at, finding_id),
            )
            if cursor.rowcount == 0:
                return None
            row = connection.execute(
                "SELECT * FROM findings WHERE id = ?", (finding_id,)
            ).fetchone()
        return self._row_to_finding(row) if row is not None else None

    def dashboard_summary(self) -> DashboardSummary:
        with self.connect() as connection:
            audit_row = connection.execute(
                """
                SELECT
                    COUNT(*) AS total_audits,
                    COALESCE(ROUND(AVG(CASE WHEN status = 'completed' THEN score END)), 0)
                        AS average_score
                FROM audits
                """
            ).fetchone()
            finding_row = connection.execute(
                """
                SELECT
                    COALESCE(SUM(
                        CASE WHEN review_status NOT IN ('resolved', 'ignored')
                        THEN 1 ELSE 0 END
                    ), 0) AS open_findings,
                    COALESCE(SUM(
                        CASE WHEN review_status NOT IN ('resolved', 'ignored')
                        AND severity = 'Critical' THEN 1 ELSE 0 END
                    ), 0) AS critical_findings
                FROM findings
                """
            ).fetchone()

        return DashboardSummary(
            total_audits=int(audit_row["total_audits"]),
            average_score=int(audit_row["average_score"]),
            open_findings=int(finding_row["open_findings"]),
            critical_findings=int(finding_row["critical_findings"]),
        )

    def delete_report(self, audit_id: str) -> str | None:
        """Delete the audit and return its stored image filename, if any."""
        with self.connect() as connection:
            row = connection.execute(
                "SELECT image_path FROM audits WHERE id = ?", (audit_id,)
            ).fetchone()
            if row is None:
                return None
            connection.execute("DELETE FROM audits WHERE id = ?", (audit_id,))
        return row["image_path"]

    def count(self) -> int:
        with self.connect() as connection:
            row = connection.execute("SELECT COUNT(*) AS count FROM audits").fetchone()
        return int(row["count"])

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
