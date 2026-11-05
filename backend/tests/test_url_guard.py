from __future__ import annotations

import socket

import pytest

from app.services import url_guard
from app.services.url_guard import UrlValidationError, validate_public_url


def fake_resolution(monkeypatch, *addresses: str) -> None:
    def _fake(host: str, port: int, *args, **kwargs):
        return [
            (socket.AF_INET, socket.SOCK_STREAM, socket.IPPROTO_TCP, "", (address, port))
            for address in addresses
        ]

    monkeypatch.setattr(url_guard.socket, "getaddrinfo", _fake)


def test_public_url_is_accepted_and_normalised(monkeypatch) -> None:
    fake_resolution(monkeypatch, "93.184.216.34")
    result = validate_public_url("HTTPS://Example.com/pricing?plan=pro#anchor")
    assert result.url == "https://Example.com/pricing?plan=pro"
    assert result.scheme == "https"
    assert result.host == "example.com"
    assert result.port == 443
    assert result.addresses == ("93.184.216.34",)


def test_http_defaults_to_port_80(monkeypatch) -> None:
    fake_resolution(monkeypatch, "93.184.216.34")
    assert validate_public_url("http://example.com").port == 80


def test_localhost_is_rejected_without_touching_dns(monkeypatch) -> None:
    def boom(*args, **kwargs):
        raise AssertionError("DNS should not be called for a blocked hostname")

    monkeypatch.setattr(url_guard.socket, "getaddrinfo", boom)
    with pytest.raises(UrlValidationError):
        validate_public_url("http://localhost:8000/admin")


@pytest.mark.parametrize(
    "address",
    ["127.0.0.1", "10.0.0.5", "172.16.4.4", "192.168.1.1", "169.254.169.254", "::1"],
)
def test_private_and_reserved_addresses_are_rejected(monkeypatch, address: str) -> None:
    fake_resolution(monkeypatch, address)
    with pytest.raises(UrlValidationError, match="private, loopback, or reserved"):
        validate_public_url("http://internal.example/")


def test_one_private_address_in_a_mixed_answer_is_rejected(monkeypatch) -> None:
    fake_resolution(monkeypatch, "93.184.216.34", "127.0.0.1")
    with pytest.raises(UrlValidationError):
        validate_public_url("https://mixed.example/")


def test_non_http_schemes_are_rejected() -> None:
    for url in ("file:///etc/passwd", "ftp://example.com/file", "javascript:alert(1)"):
        with pytest.raises(UrlValidationError):
            validate_public_url(url)


def test_credentials_are_rejected() -> None:
    with pytest.raises(UrlValidationError, match="credentials"):
        validate_public_url("https://user:pass@example.com/")


def test_non_standard_ports_are_rejected(monkeypatch) -> None:
    fake_resolution(monkeypatch, "93.184.216.34")
    with pytest.raises(UrlValidationError, match="Port 8080"):
        validate_public_url("http://example.com:8080/")


def test_custom_allowed_ports_are_honoured(monkeypatch) -> None:
    fake_resolution(monkeypatch, "93.184.216.34")
    result = validate_public_url(
        "http://example.com:8080/", allowed_ports=(8080,)
    )
    assert result.port == 8080


def test_empty_and_overlong_urls_are_rejected() -> None:
    with pytest.raises(UrlValidationError):
        validate_public_url("   ")
    with pytest.raises(UrlValidationError, match="2048"):
        validate_public_url("https://example.com/" + "a" * 2048)


def test_control_characters_are_rejected() -> None:
    with pytest.raises(UrlValidationError, match="control characters"):
        validate_public_url("https://example.com/\r\nHost: evil")


def test_dns_failure_is_reported(monkeypatch) -> None:
    def fail(*args, **kwargs):
        raise socket.gaierror("not found")

    monkeypatch.setattr(url_guard.socket, "getaddrinfo", fail)
    with pytest.raises(UrlValidationError, match="Could not resolve"):
        validate_public_url("https://does-not-exist.example/")


def test_private_targets_allowed_only_when_explicitly_enabled(monkeypatch) -> None:
    fake_resolution(monkeypatch, "127.0.0.1")
    result = validate_public_url(
        "http://localhost:4321/",
        allow_private=True,
        allowed_ports=(4321,),
    )
    assert result.host == "localhost"
    assert result.addresses == ("127.0.0.1",)
