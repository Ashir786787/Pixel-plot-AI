"""Run the reviewed evaluation set against a vision provider.

Usage (from the backend directory):

    .\\.venv\\Scripts\\python.exe evaluation\\run_eval.py --provider mock
    .\\.venv\\Scripts\\python.exe evaluation\\run_eval.py --provider groq

The provider is selected explicitly so a recorded run always states which
model produced it. API keys still come from the normal backend environment
(`backend/.env` or process variables) and are never written to the results.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from dataclasses import replace
from datetime import datetime, timezone
from pathlib import Path
from time import perf_counter
from typing import Any

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.api.schemas.finding import Finding  # noqa: E402
from app.core.config import Settings  # noqa: E402
from app.services.image_processing import process_image  # noqa: E402
from app.services.llm import (  # noqa: E402
    VisionError,
    VisionParseError,
    VisionProviderError,
    VisionRateLimitError,
    VisionTimeoutError,
)
from app.services.prompts import AUDIT_PROMPT_VERSION  # noqa: E402
from app.services.scoring import (  # noqa: E402
    deduplicate_findings,
    finding_priority,
    rank_findings,
)
from app.services.vision import VisionProvider, build_vision_provider  # noqa: E402
from evaluation.metrics import aggregate, evaluate_case  # noqa: E402

CASES_DIR = Path(__file__).resolve().parent / "cases"
DEFAULT_MANIFEST = CASES_DIR / "manifest.json"
DEFAULT_OUTPUT_DIR = Path(__file__).resolve().parent / "results"


def load_manifest(path: Path) -> dict[str, Any]:
    manifest = json.loads(path.read_text(encoding="utf-8"))
    cases = manifest.get("cases")
    if not isinstance(cases, list) or not cases:
        raise ValueError(f"{path} does not contain any evaluation cases")
    seen: set[str] = set()
    for case in cases:
        case_id = case.get("id")
        if not case_id or case_id in seen:
            raise ValueError(f"{path} contains a missing or duplicate case id: {case_id!r}")
        seen.add(case_id)
        image = path.parent / case.get("image", "")
        if not image.is_file():
            raise ValueError(f"Case {case_id!r} points at a missing image: {image}")
        expected = case.get("expected")
        if not isinstance(expected, list) or not expected:
            raise ValueError(f"Case {case_id!r} has no expected issues")
        for issue in expected:
            if not issue.get("category"):
                raise ValueError(f"Case {case_id!r} has an expected issue without a category")
    return manifest


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _build_findings(analysis_findings) -> list[Finding]:
    unique = deduplicate_findings(analysis_findings)
    findings = [
        Finding(
            **finding.model_dump(),
            id=f"fnd-eval-{index:02d}",
            priority=finding_priority(finding),
        )
        for index, finding in enumerate(unique)
    ]
    return rank_findings(findings)


async def _analyze_with_retry(
    provider: VisionProvider,
    image,
    viewport: str,
    *,
    retries: int,
    max_wait: float,
    min_wait: float,
    transient_retries: int,
) -> tuple[object, int, float]:
    """Call the provider, waiting out rate limits and transient failures.

    Returns the analysis, the number of attempts, and the duration of the
    successful request only (retry waits are reported separately by the caller).
    """
    attempt = 0
    while True:
        attempt += 1
        started = perf_counter()
        try:
            analysis = await provider.analyze(image, viewport)
            return analysis, attempt, round(perf_counter() - started, 3)
        except VisionRateLimitError as exc:
            if attempt > retries:
                raise
            wait = max(float(exc.retry_after or 30), min_wait)
            wait = min(wait, max_wait)
            print(f"  rate limited; retrying in {wait:.0f}s (attempt {attempt}/{retries})")
            await asyncio.sleep(wait)
        except (VisionProviderError, VisionTimeoutError, VisionParseError) as exc:
            if attempt > transient_retries:
                raise
            print(
                f"  transient failure ({exc.message}); retrying in 5s "
                f"(attempt {attempt}/{transient_retries})"
            )
            await asyncio.sleep(5)


async def evaluate_manifest(
    provider: VisionProvider,
    settings: Settings,
    manifest: dict[str, Any],
    *,
    manifest_path: Path,
    provider_id: str,
    retries: int = 3,
    max_wait: float = 65.0,
    min_wait: float = 30.0,
    transient_retries: int = 2,
    delay_seconds: float = 0.0,
) -> dict[str, Any]:
    results: list[dict[str, Any]] = []
    for case in manifest["cases"]:
        image_path = manifest_path.parent / case["image"]
        image = process_image(
            image_path.read_bytes(),
            case["image"],
            max_bytes=settings.max_upload_bytes,
            max_pixels=settings.max_image_pixels,
            max_dimension=settings.max_image_dimension,
        )

        started = perf_counter()
        error: str | None = None
        attempts = 0
        dropped_findings = 0
        request_seconds: float | None = None
        try:
            analysis, attempts, request_seconds = await _analyze_with_retry(
                provider,
                image,
                case.get("viewport", ""),
                retries=retries,
                max_wait=max_wait,
                min_wait=min_wait,
                transient_retries=transient_retries,
            )
            findings = _build_findings(analysis.findings)
            dropped_findings = getattr(analysis, "dropped_findings", 0)
        except VisionError as exc:
            error = exc.message
            findings = []
        except Exception as exc:  # noqa: BLE001 - the harness must record, not crash
            error = f"{type(exc).__name__}: {exc}"
            findings = []
        wall_seconds = round(perf_counter() - started, 3)

        result = evaluate_case(case, findings, latency_seconds=request_seconds)
        result["attempts"] = attempts
        result["wallSeconds"] = wall_seconds
        result["droppedFindings"] = dropped_findings
        result["schemaValid"] = error is None and dropped_findings == 0
        result["findings"] = [
            {
                "id": item.id,
                "title": item.title,
                "category": item.category.value,
                "severity": item.severity.value,
                "priority": item.priority,
            }
            for item in findings
        ]
        if error is not None:
            result["error"] = error
        results.append(result)
        status = "error" if error else f"{result['matchedIssues']}/{result['expectedIssues']}"
        print(f"{case['id']:<24} {status:>7}  {wall_seconds:>6.2f}s")
        if delay_seconds > 0:
            await asyncio.sleep(delay_seconds)

    summary = aggregate(results)
    summary["failedCases"] = sum(1 for result in results if result.get("error"))
    completed = [result for result in results if not result.get("error")]
    valid_outputs = [result for result in completed if result.get("schemaValid")]
    summary["schemaValidity"] = (
        round(len(valid_outputs) / len(completed), 3) if completed else None
    )
    return {
        "schemaVersion": "1.0.0",
        "generatedAt": _now_iso(),
        "provider": provider.provider_name,
        "providerId": provider_id,
        "model": provider.model,
        "maxCompletionTokens": settings.max_completion_tokens,
        "promptVersion": AUDIT_PROMPT_VERSION,
        "manifest": manifest_path.name,
        "manifestVersion": manifest.get("version"),
        "reviewedAt": manifest.get("reviewedAt"),
        "aggregate": summary,
        "cases": results,
    }


def render_markdown(run: dict[str, Any], manifest: dict[str, Any]) -> str:
    summary = run["aggregate"]
    intent = {case["id"]: case.get("intent", "") for case in manifest["cases"]}
    names = {case["id"]: case.get("name", case["id"]) for case in manifest["cases"]}

    def percent(value: float | None) -> str:
        return "n/a" if value is None else f"{value * 100:.0f}%"

    lines = [
        "# PixelPilot AI evaluation results",
        "",
        f"- Generated: {run['generatedAt']}",
        f"- Provider: {run['provider']} (`{run['model']}`)",
        f"- Max completion tokens: {run.get('maxCompletionTokens')}",
        f"- Prompt: {run['promptVersion']}",
        f"- Manifest: `{run['manifest']}` v{run['manifestVersion']} "
        f"(labels reviewed {run['reviewedAt']})",
        f"- Cases: {summary['cases']} ({summary['failedCases']} failed)",
        "",
        "## Aggregate",
        "",
        "| Metric | Value |",
        "|---|---|",
        f"| Reference issues | {summary['expectedIssues']} |",
        f"| Recalled issues | {summary['matchedIssues']} |",
        f"| Issue recall | {percent(summary['issueRecall'])} |",
        f"| Category recall | {percent(summary['categoryRecall'])} |",
        f"| Severity agreement (matched) | {percent(summary['severityAgreement'])} |",
        f"| Schema validity (completed outputs) | {percent(summary.get('schemaValidity'))} |",
        f"| Mean findings per case | {summary['meanFindings']} |",
        f"| Unmatched model findings | {summary['unmatchedFindings']} |",
        f"| Mean model latency | {summary['meanLatencySeconds']} s |",
        f"| Max model latency | {summary['maxLatencySeconds']} s |",
        f"| Mean wall time per case | {summary['meanWallSeconds']} s |",
        f"| Max wall time per case | {summary['maxWallSeconds']} s |",
        "",
        "## Per case",
        "",
        "| Case | Recalled | Category recall | Severity agreement | Findings | Schema | Model | Wall |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for result in run["cases"]:
        recall = f"{result['matchedIssues']}/{result['expectedIssues']}"
        if result.get("error"):
            recall += " (error)"
        latency = (
            "n/a"
            if result["latencySeconds"] is None
            else f"{result['latencySeconds']:.2f}"
        )
        lines.append(
            "| {name} | {recall} | {category} | {severity} | {findings} | {schema} | "
            "{latency} s | {wall} s |".format(
                name=names.get(result["caseId"], result["caseId"]),
                recall=recall,
                category=percent(result["categoryRecall"]),
                severity=percent(result["severityAgreement"]),
                findings=result["findingCount"],
                schema=(
                    "error"
                    if result.get("error")
                    else (
                        "repaired"
                        if result.get("droppedFindings")
                        else "valid"
                    )
                ),
                latency=latency,
                wall=result["wallSeconds"],
            )
        )

    lines.extend(["", "## Detail", ""])
    for result in run["cases"]:
        lines.append(f"### {names.get(result['caseId'], result['caseId'])}")
        lines.append("")
        lines.append(f"_{intent.get(result['caseId'], '')}_")
        lines.append("")
        if result.get("error"):
            lines.append(f"**Provider error:** {result['error']}")
            lines.append("")
        if result.get("droppedFindings"):
            lines.append(
                f"**Schema repair:** dropped {result['droppedFindings']} invalid "
                "finding(s) from this response."
            )
            lines.append("")
        for item in result["matches"]:
            if item["matched"]:
                lines.append(
                    f"- Matched **{item['label']}** -> *{item['findingTitle']}* "
                    f"({item['actualCategory']}, {item['actualSeverity']})"
                )
            else:
                lines.append(f"- Missed **{item['label']}** ({item['expectedCategory']})")
        if result.get("findings"):
            lines.append("")
            lines.append("Model findings:")
            lines.append("")
            for item in result["findings"]:
                lines.append(
                    f"- `{item['category']}` / {item['severity']} / priority "
                    f"{item['priority']}: {item['title']}"
                )
        lines.append("")

    lines.extend(
        [
            "## How to read this",
            "",
            "A reference issue counts as recalled when a finding has the same category and",
            "contains at least one label keyword in its title, evidence, recommendation, or",
            "implementation hint. Extra findings are reported as unmatched but are not",
            "automatically wrong: the model may notice real defects the labels did not list.",
            "Metrics therefore describe agreement with this small synthetic fixture, not",
            "objective UX accuracy or performance on production screenshots.",
            "",
        ]
    )
    return "\n".join(lines)


def _parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--provider",
        choices=("mock", "groq", "gemini"),
        default=None,
        help="Provider to evaluate. Defaults to VISION_PROVIDER from the environment.",
    )
    parser.add_argument("--manifest", type=Path, default=DEFAULT_MANIFEST)
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=DEFAULT_OUTPUT_DIR,
        help="Directory for the JSON and Markdown reports.",
    )
    parser.add_argument(
        "--cases",
        default=None,
        help="Comma-separated case ids to run (default: every case).",
    )
    parser.add_argument(
        "--name",
        default=None,
        help="Base filename for the reports (default: <provider>-<model>).",
    )
    parser.add_argument(
        "--retries",
        type=int,
        default=3,
        help="How many times to wait out a provider rate limit per case (default: 3).",
    )
    parser.add_argument(
        "--max-retry-wait",
        type=float,
        default=65.0,
        help="Upper bound in seconds for a single rate-limit wait (default: 65).",
    )
    parser.add_argument(
        "--min-retry-wait",
        type=float,
        default=30.0,
        help="Lower bound in seconds for a single rate-limit wait (default: 30). "
        "Use ~65 for providers with a tight tokens-per-minute budget.",
    )
    parser.add_argument(
        "--transient-retries",
        type=int,
        default=2,
        help="Retries for transient provider, timeout, or parse failures per case "
        "(default: 2).",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=0.0,
        help="Pause in seconds between cases, useful for tight token limits.",
    )
    parser.add_argument(
        "--max-completion-tokens",
        type=int,
        default=None,
        help="Override VISION_MAX_COMPLETION_TOKENS for this run (lower values "
        "consume less of a provider's tokens-per-minute budget).",
    )
    return parser.parse_args(argv)


async def _main(argv: list[str] | None = None) -> int:
    args = _parse_args(argv)
    manifest_path = args.manifest.resolve()
    manifest = load_manifest(manifest_path)

    if args.cases:
        wanted = {item.strip() for item in args.cases.split(",") if item.strip()}
        manifest = {
            **manifest,
            "cases": [case for case in manifest["cases"] if case["id"] in wanted],
        }
        if not manifest["cases"]:
            print(f"No cases matched: {args.cases}", file=sys.stderr)
            return 2

    settings = Settings()
    provider_id = (args.provider or settings.vision_provider).strip().lower()
    overrides = {"vision_provider": provider_id}
    if args.max_completion_tokens is not None:
        overrides["max_completion_tokens"] = args.max_completion_tokens
    settings = replace(settings, **overrides)
    try:
        provider = build_vision_provider(settings)
    except VisionError as exc:
        print(f"Cannot build the {provider_id!r} provider: {exc.message}", file=sys.stderr)
        return 2

    print(f"Evaluating {len(manifest['cases'])} case(s) with {provider.provider_name}")
    run = await evaluate_manifest(
        provider,
        settings,
        manifest,
        manifest_path=manifest_path,
        provider_id=provider_id,
        retries=args.retries,
        max_wait=args.max_retry_wait,
        min_wait=args.min_retry_wait,
        transient_retries=args.transient_retries,
        delay_seconds=args.delay,
    )

    args.output_dir.mkdir(parents=True, exist_ok=True)
    base = args.name or f"{provider_id}-{provider.model.replace('/', '-')}"
    json_path = args.output_dir / f"{base}.json"
    markdown_path = args.output_dir / f"{base}.md"
    json_path.write_text(json.dumps(run, indent=2) + "\n", encoding="utf-8")
    markdown_path.write_text(render_markdown(run, manifest), encoding="utf-8")

    summary = run["aggregate"]
    print(
        f"\nIssue recall {summary['issueRecall']} | category recall "
        f"{summary['categoryRecall']} | severity agreement {summary['severityAgreement']}"
    )
    print(f"Wrote {json_path}")
    print(f"Wrote {markdown_path}")
    return 0 if summary["failedCases"] < summary["cases"] else 1


def main() -> None:
    raise SystemExit(asyncio.run(_main()))


if __name__ == "__main__":
    main()
