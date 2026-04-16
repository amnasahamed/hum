"""
Emergent Object Storage helper.
- init_storage(): call once at startup.
- put_bytes(path, data, content_type): upload bytes, returns storage path.
- fetch_bytes(path): download bytes + content type.

No auth on served media (IG ingest posts are public discovery content).
"""
import os
import logging
import requests

logger = logging.getLogger(__name__)

STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY", "")
APP_NAME = "hum"

_storage_key: str | None = None


def init_storage() -> str | None:
    """Initialize once. Returns storage_key or None on failure (non-fatal)."""
    global _storage_key
    if _storage_key:
        return _storage_key
    if not EMERGENT_KEY:
        logger.warning("EMERGENT_LLM_KEY missing — object storage disabled")
        return None
    try:
        resp = requests.post(
            f"{STORAGE_URL}/init",
            json={"emergent_key": EMERGENT_KEY},
            timeout=30,
        )
        resp.raise_for_status()
        _storage_key = resp.json()["storage_key"]
        logger.info("Object storage initialized")
        return _storage_key
    except Exception as e:
        logger.error(f"Storage init failed: {e}")
        return None


def is_ready() -> bool:
    return _storage_key is not None


def put_bytes(path: str, data: bytes, content_type: str) -> dict | None:
    """Upload bytes. Returns {path, size, etag} or None on failure."""
    key = init_storage()
    if not key:
        return None
    try:
        resp = requests.put(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key, "Content-Type": content_type},
            data=data,
            timeout=120,
        )
        resp.raise_for_status()
        return resp.json()
    except Exception as e:
        logger.error(f"put_bytes failed for {path}: {e}")
        return None


def fetch_bytes(path: str) -> tuple[bytes, str] | None:
    """Download bytes. Returns (content, content_type) or None."""
    key = init_storage()
    if not key:
        return None
    try:
        resp = requests.get(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key},
            timeout=60,
        )
        resp.raise_for_status()
        return resp.content, resp.headers.get("Content-Type", "application/octet-stream")
    except Exception as e:
        logger.error(f"fetch_bytes failed for {path}: {e}")
        return None
