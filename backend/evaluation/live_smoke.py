r"""Live end-to-end smoke test against a running PixelPilot API.

The offline pytest suite injects fake providers, so it never exercises the real
network path. This script drives the running server over HTTP with the
configured provider and checks that upload, report retrieval, history,
redesign, per-finding code suggestions, review state, PDF export, URL capture
with axe-core, SSRF rejection, and deletion all work together. It deletes the
audits it creates, so it leaves the database and upload directory clean.

Start the backend first, then run it from `backend/`:

    .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
    .\.venv\Scripts\python.exe evaluation\live_smoke.py

A live Groq run on the free tier will hit the per-minute input-token cap when
several image requests happen in one minute. The script waits and retries on
rate limits, so a full run can take a few minutes. Use `--provider mock` on the
server for a fast structural check without quota waits.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

import httpx

CASES_DIR = Path(__file__).resolve().parent / "cases"
DEFAULT_FIXTURE = CASES_DIR / "cluttered_nav.png"


class SmokeTest:
    def __init__(self, args: argparse.Namespace) -> None:
        self.base = args.base_url.rstrip("/")
        self.retry_wait = args.retry_wait
        self.attempts = args.attempts
        self.pace = args.pace
        self.checks: list[dict[str, object]] = []
        self.failures: list[str] = []
        self.timings: dict[str, float] = {}

    def wait_turn(self) -> None:
        """Space image requests so a free-tier per-minute budget can recover."""
        if self.pace > 0:
            print(f"    pacing {self.pace:.0f}s before the next provider request")
            time.sleep(self.pace)

    def check(self, name: str, condition: bool, detail: object = None) -> None:
        self.checks.append({"check": name, "ok": bool(condition), "detail": detail})
        print(f"[{'PASS' if condition else 'FAIL'}] {name}" + (f" -> {detail}" if detail is not None else ""))
        if not condition:
            self.failures.append(name)

    def request(self, client: httpx.Client, method: str, path: str, **kwargs) -> httpx.Response:
        for attempt in range(1, self.attempts + 1):
            started = time.perf_counter()
            response = client.request(method, self.base + path, **kwargs)
            elapsed = time.perf_counter() - started
            rate_limited = response.status_code == 429
            transient = False
            if response.status_code in (400, 502, 503):
                try:
                    detail = str(response.json().get("detail", "")).lower()
                except ValueError:
                    detail = ""
                rate_limited = "rate limit" in detail
                transient = (
                    "could not reach" in detail
                    or "temporarily unavailable" in detail
                    or "could not resolve" in detail
                )
            if (not rate_limited and not transient) or attempt == self.attempts:
                self.timings[f"{method} {path}"] = round(elapsed, 2)
                return response
            if rate_limited:
                retry_after = response.headers.get("Retry-After")
                wait = float(retry_after) if retry_after and retry_after.isdigit() else 0.0
                wait = min(max(wait, self.retry_wait), self.retry_wait + 30.0)
                reason = "rate limited"
            else:
                wait = 10.0
                reason = "transient provider failure"
            print(
                f"    {method} {path} -> {reason}; waiting {wait:.0f}s "
                f"(attempt {attempt}/{self.attempts})"
            )
            time.sleep(wait)
        raise AssertionError("unreachable")

    def authenticate(self, client: httpx.Client, args: argparse.Namespace) -> bool:
        """Create the first workspace admin or sign in with the smoke account."""
        status = client.get(self.base + "/auth/status")
        if status.status_code != 200:
            print("Auth status unavailable:", status.status_code)
            return False

        payload = status.json()
        if payload.get("setupRequired"):
            response = client.post(
                self.base + "/auth/setup",
                json={
                    "email": args.email,
                    "password": args.password,
                    "displayName": "Smoke Test Admin",
                },
            )
            self.check("first-run workspace setup", response.status_code == 201, response.status_code)
        elif payload.get("authenticated"):
            return True
        else:
            response = client.post(
                self.base + "/auth/login",
                json={"email": args.email, "password": args.password},
            )
            self.check("smoke account signs in", response.status_code == 200, response.status_code)

        if response.status_code not in (200, 201):
            print(response.text[:2000])
            return False

        me = client.get(self.base + "/auth/me")
        self.check("authenticated session is active", me.status_code == 200, me.status_code)
        return me.status_code == 200

    def run(self, args: argparse.Namespace) -> int:
        fixture = Path(args.fixture)
        with httpx.Client(timeout=180.0) as client:
            deadline = time.time() + 60
            while time.time() < deadline:
                try:
                    health = client.get(self.base + "/health")
                    if health.status_code == 200:
                        break
                except httpx.HTTPError:
                    pass
                time.sleep(1)
            else:
                print("Server did not become healthy at", self.base)
                return 1

            if not self.authenticate(client, args):
                return 1

            health = client.get(self.base + "/health")
            payload = health.json()
            self.check("health reports ok", payload.get("status") == "ok", payload)
            self.check("vision provider ready", bool(payload.get("visionReady")))
            self.check(
                "accessibility available",
                bool(payload.get("accessibilityReady")),
                payload.get("accessibilityEnabled"),
            )

            with fixture.open("rb") as handle:
                response = self.request(
                    client,
                    "POST",
                    "/audits/upload",
                    files={"file": (fixture.name, handle, "image/png")},
                    data={"viewport": "1440 x 900"},
                )
            self.check("upload returns 201", response.status_code == 201, response.status_code)
            if response.status_code != 201:
                print(response.text[:2000])
                return 1
            report = response.json()
            audit_id = report["id"]
            print(
                f"    audit {audit_id}: provider={report['provider']} "
                f"score={report['score']} findings={len(report['findings'])}"
            )
            self.check(
                "upload provider identified",
                bool(report["provider"]) and "vision" in report["provider"].lower(),
                report["provider"],
            )
            self.check("upload input type screenshot", report["inputType"] == "screenshot")
            self.check("upload has findings", len(report["findings"]) > 0, len(report["findings"]))
            self.check("upload has six category scores", len(report["categoryScores"]) == 6)
            self.check(
                "finding ids unique",
                len({item["id"] for item in report["findings"]}) == len(report["findings"]),
            )
            self.check(
                "finding payload camelCase",
                "reviewStatus" in report["findings"][0],
                sorted(report["findings"][0].keys()),
            )

            image_url = report["imageUrl"]
            served = client.get(self.base.removesuffix("/api") + image_url)
            self.check("stored screenshot served", served.status_code == 200, served.status_code)

            fetched = self.request(client, "GET", f"/audits/{audit_id}")
            self.check("report retrievable", fetched.status_code == 200)
            self.check("report round-trips", fetched.json()["id"] == audit_id)

            listed = self.request(client, "GET", "/audits")
            self.check(
                "audit appears in history",
                any(item["id"] == audit_id for item in listed.json()),
            )

            summary = self.request(client, "GET", "/audits/summary")
            self.check("summary counts the audit", summary.json()["totalAudits"] >= 1, summary.json())

            self.wait_turn()
            redesign = self.request(client, "POST", f"/audits/{audit_id}/redesign")
            self.check("redesign returns 200", redesign.status_code == 200, redesign.status_code)
            if redesign.status_code == 200:
                spec = redesign.json()
                self.check("redesign has concept", len(spec.get("concept", "")) >= 10)
                self.check(
                    "redesign has tokens or changes",
                    bool(spec.get("tokens")) or bool(spec.get("changes")),
                    {
                        "tokens": len(spec.get("tokens", [])),
                        "changes": len(spec.get("changes", [])),
                    },
                )
                self.check("redesign has model", bool(spec.get("model")), spec.get("model"))
            else:
                print(redesign.text[:2000])

            persisted = self.request(client, "GET", f"/audits/{audit_id}").json()
            self.check("redesign persisted", persisted.get("redesign") is not None)

            finding = report["findings"][0]
            self.wait_turn()
            code = self.request(
                client, "POST", f"/audits/{audit_id}/findings/{finding['id']}/code"
            )
            self.check("code suggestion returns 200", code.status_code == 200, code.status_code)
            if code.status_code == 200:
                suggestion = code.json()
                self.check(
                    "code suggests css or react",
                    bool(suggestion.get("css") or suggestion.get("react")),
                )
                self.check("code links finding", suggestion.get("findingId") == finding["id"])
                self.check("code has summary", len(suggestion.get("summary", "")) >= 5)
            else:
                print(code.text[:2000])

            persisted = self.request(client, "GET", f"/audits/{audit_id}").json()
            self.check(
                "code suggestion persisted",
                any(
                    item["findingId"] == finding["id"]
                    for item in persisted.get("codeSuggestions", [])
                ),
            )

            patched = self.request(
                client,
                "PATCH",
                f"/findings/{finding['id']}",
                json={"status": "acknowledged", "note": "Smoke test note"},
            )
            self.check("review patch returns 200", patched.status_code == 200, patched.status_code)
            if patched.status_code == 200:
                body = patched.json()
                self.check(
                    "review status saved",
                    body.get("reviewStatus") == "acknowledged",
                    body.get("reviewStatus"),
                )
                self.check(
                    "review note saved",
                    body.get("reviewNote") == "Smoke test note",
                    body.get("reviewNote"),
                )
                self.check("reviewedAt set", bool(body.get("reviewedAt")))

            status_only = self.request(
                client, "PATCH", f"/findings/{finding['id']}", json={"status": "resolved"}
            )
            self.check(
                "status-only patch keeps note",
                status_only.status_code == 200
                and status_only.json().get("reviewNote") == "Smoke test note",
                status_only.json().get("reviewNote"),
            )

            cleared = self.request(
                client,
                "PATCH",
                f"/findings/{finding['id']}",
                json={"status": "open", "note": ""},
            )
            self.check(
                "empty note clears note",
                cleared.status_code == 200 and cleared.json().get("reviewNote") is None,
                cleared.json().get("reviewNote"),
            )

            summary_after = self.request(client, "GET", "/audits/summary").json()
            self.check(
                "summary reflects open findings", summary_after["openFindings"] > 0, summary_after
            )

            missing = self.request(
                client, "PATCH", "/findings/does-not-exist", json={"status": "open"}
            )
            self.check("unknown finding returns 404", missing.status_code == 404, missing.status_code)

            export = self.request(client, "GET", f"/audits/{audit_id}/export")
            self.check("pdf export returns 200", export.status_code == 200, export.status_code)
            self.check(
                "pdf content type", export.headers.get("content-type") == "application/pdf"
            )
            self.check(
                "pdf is attachment",
                "attachment" in export.headers.get("content-disposition", ""),
            )
            self.check("pdf magic bytes", export.content[:5] == b"%PDF-", len(export.content))
            self.check("pdf is non-trivial", len(export.content) > 4_000, len(export.content))
            if args.pdf_output:
                Path(args.pdf_output).write_bytes(export.content)

            self.wait_turn()
            url_audit = self.request(
                client,
                "POST",
                "/audits/url",
                json={"url": args.url, "viewport": "1440 x 900"},
            )
            self.check("url capture returns 201", url_audit.status_code == 201, url_audit.status_code)
            url_id = None
            if url_audit.status_code == 201:
                captured = url_audit.json()
                url_id = captured["id"]
                print(
                    f"    url audit {url_id}: score={captured['score']} "
                    f"findings={len(captured['findings'])}"
                )
                self.check("url input type", captured["inputType"] == "url")
                accessibility = captured.get("accessibility")
                self.check("accessibility attached", accessibility is not None)
                if accessibility:
                    self.check(
                        "accessibility engine axe-core",
                        str(accessibility.get("engine", "")).startswith("axe-core"),
                        accessibility.get("engine"),
                    )
                    self.check(
                        "accessibility status complete",
                        accessibility.get("status") == "complete",
                        accessibility.get("status"),
                    )
                    self.check(
                        "accessibility score present",
                        isinstance(accessibility.get("score"), int),
                        accessibility.get("score"),
                    )
            else:
                print(url_audit.text[:2000])

            blocked = self.request(
                client, "POST", "/audits/url", json={"url": "http://127.0.0.1:9/"}
            )
            self.check("private URL blocked with 400", blocked.status_code == 400, blocked.status_code)
            self.check("blocked URL has detail", "detail" in blocked.json())

            for identifier in [item for item in (audit_id, url_id) if item]:
                removed = self.request(client, "DELETE", f"/audits/{identifier}")
                self.check(
                    f"delete {identifier[:8]} returns 204",
                    removed.status_code == 204,
                    removed.status_code,
                )
                gone = self.request(client, "GET", f"/audits/{identifier}")
                self.check(f"deleted {identifier[:8]} returns 404", gone.status_code == 404)

            stale = client.get(self.base.removesuffix("/api") + image_url)
            self.check(
                "deleted screenshot no longer served", stale.status_code == 404, stale.status_code
            )

        result = {
            "checks": self.checks,
            "failures": self.failures,
            "timingsSeconds": self.timings,
        }
        if args.result:
            Path(args.result).write_text(json.dumps(result, indent=2), encoding="utf-8")
        print()
        print(f"{len(self.checks) - len(self.failures)}/{len(self.checks)} checks passed")
        if self.failures:
            print("FAILURES:", self.failures)
            return 1
        return 0


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--base-url", default="http://127.0.0.1:8000/api", help="API root including /api"
    )
    parser.add_argument(
        "--fixture",
        default=str(DEFAULT_FIXTURE),
        help="Screenshot uploaded by the test (default: evaluation/cases/cluttered_nav.png)",
    )
    parser.add_argument(
        "--url", default="https://example.com", help="Public URL captured by the test"
    )
    parser.add_argument(
        "--email",
        default=os.getenv("PIXELPLOT_SMOKE_EMAIL", "smoke-admin@example.com"),
        help="Admin email used to sign in (created automatically on a fresh database)",
    )
    parser.add_argument(
        "--password",
        default=os.getenv("PIXELPLOT_SMOKE_PASSWORD", "smoke-test-password"),
        help="Password for the smoke admin account",
    )
    parser.add_argument(
        "--retry-wait",
        type=float,
        default=62.0,
        help="Seconds to wait after a provider rate limit (default: 62)",
    )
    parser.add_argument(
        "--attempts", type=int, default=8, help="Maximum attempts per request (default: 8)"
    )
    parser.add_argument(
        "--pace",
        type=float,
        default=0.0,
        help=(
            "Seconds to wait before each image request after the first "
            "(use about 70 on the Groq free tier to avoid 429s)"
        ),
    )
    parser.add_argument("--result", help="Optional path for a JSON result file")
    parser.add_argument("--pdf-output", help="Optional path to save the exported PDF")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    if not Path(args.fixture).is_file():
        print("Fixture not found:", args.fixture)
        return 2
    print("Live smoke test against", args.base_url)
    return SmokeTest(args).run(args)


if __name__ == "__main__":
    sys.exit(main())
