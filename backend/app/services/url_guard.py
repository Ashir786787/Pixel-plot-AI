"""SSRF protection for public URL capture.

Every URL that the headless browser is asked to load - the initial page, any
redirect, and every subresource - is checked here before the request is
allowed. Only http/https URLs on public, globally routable addresses are
accepted. Loopback, private, link-local, multicast, and reserved ranges are
rejected, which blocks the classic SSRF targets such as cloud metadata
endpoints (169.254.169.254), localhost admin panels, and internal hostnames.

DNS is resolved before the browser navigates. There is an unavoidable
time-of-check/time-of-use window between this resolution and the browser's own
lookup; the route guard repeats validation for every request to narrow it.
Production deployments should additionally enforce network egress rules.
"""

from __future__ import annotations

import ipaddress
import socket
from dataclasses import dataclass
from urllib.parse import urlsplit, urlunsplit

DEFAULT_PORTS = (80, 443)
BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "ip6-localhost",
    "ip6-loopback",
}


class UrlValidationError(Exception):
    """Raised when a URL is malformed or targets a non-public address."""

    status_code = 400

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


@dataclass(frozen=True)
class ValidatedUrl:
    url: str
    scheme: str
    host: str
    port: int
    addresses: tuple[str, ...]


def _normalise_host(host: str) -> str:
    cleaned = host.strip().lower().rstrip(".")
    if not cleaned:
        raise UrlValidationError("The URL is missing a hostname.")
    return cleaned


def _resolve_addresses(host: str, port: int, *, allow_private: bool) -> tuple[str, ...]:
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise UrlValidationError(
            f"Could not resolve the hostname {host!r}. Check the URL and try again."
        ) from exc
    except OSError as exc:
        raise UrlValidationError("The URL hostname could not be resolved.") from exc

    addresses: list[str] = []
    for info in infos:
        raw = str(info[4][0]).split("%", 1)[0]
        try:
            address = ipaddress.ip_address(raw)
        except ValueError:
            continue
        if not allow_private and not address.is_global:
            raise UrlValidationError(
                "The URL resolves to a private, loopback, or reserved address. "
                "Only public web pages can be captured."
            )
        addresses.append(str(address))

    if not addresses:
        raise UrlValidationError("The URL hostname did not resolve to an IP address.")
    return tuple(dict.fromkeys(addresses))


def validate_public_url(
    url: str,
    *,
    allow_private: bool = False,
    allowed_ports: tuple[int, ...] = DEFAULT_PORTS,
    max_length: int = 2048,
) -> ValidatedUrl:
    """Validate a URL and return its normalised form plus resolved addresses."""
    value = (url or "").strip()
    if not value:
        raise UrlValidationError("Enter a public URL to capture.")
    if len(value) > max_length:
        raise UrlValidationError(f"URLs must be {max_length} characters or fewer.")
    if any(ord(character) < 32 or ord(character) == 127 for character in value):
        raise UrlValidationError("The URL contains invalid control characters.")

    try:
        parsed = urlsplit(value)
        scheme = parsed.scheme.lower()
        port = parsed.port
    except ValueError as exc:
        raise UrlValidationError("The URL could not be parsed. Check it and try again.") from exc

    if scheme not in {"http", "https"}:
        raise UrlValidationError("Only http:// and https:// URLs can be captured.")
    if parsed.username or parsed.password:
        raise UrlValidationError("URLs containing credentials are not supported.")
    if not parsed.hostname:
        raise UrlValidationError("The URL is missing a hostname.")

    host = _normalise_host(parsed.hostname)
    if not allow_private and host in BLOCKED_HOSTNAMES:
        raise UrlValidationError("Loopback and local hostnames cannot be captured.")

    effective_port = port or (443 if scheme == "https" else 80)
    if effective_port not in allowed_ports:
        allowed = ", ".join(str(item) for item in allowed_ports)
        raise UrlValidationError(
            f"Port {effective_port} is not allowed. Use one of: {allowed}."
        )

    addresses = _resolve_addresses(host, effective_port, allow_private=allow_private)

    normalised = urlunsplit(
        (
            scheme,
            parsed.netloc,
            parsed.path or "/",
            parsed.query,
            "",
        )
    )
    return ValidatedUrl(
        url=normalised,
        scheme=scheme,
        host=host,
        port=effective_port,
        addresses=addresses,
    )
