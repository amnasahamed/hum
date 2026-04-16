"""
Apify Instagram Post Scraper wrapper.
Uses the hosted actor `apify/instagram-post-scraper` via run-sync-get-dataset-items.
"""
import os
import logging
from typing import List, Dict, Any
import httpx

logger = logging.getLogger(__name__)

APIFY_TOKEN = os.environ.get("APIFY_TOKEN", "")
APIFY_ACTOR_URL = (
    "https://api.apify.com/v2/acts/apify~instagram-post-scraper/"
    "run-sync-get-dataset-items"
)
DEFAULT_TIMEOUT = 120.0  # seconds


def _clean_handle(handle: str) -> str:
    """Accepts @handle, handle, or full URL. Returns plain username."""
    h = handle.strip()
    if h.startswith("http"):
        # extract last path segment
        h = h.rstrip("/").split("/")[-1]
    if h.startswith("@"):
        h = h[1:]
    return h


async def scrape_accounts(handles: List[str], posts_per_account: int = 5) -> List[Dict[str, Any]]:
    """
    Scrape latest N posts for each handle. Returns flat list of raw post dicts.
    Each item typically has: url, caption, displayUrl, timestamp, likesCount,
    commentsCount, ownerUsername, type, etc.
    """
    if not APIFY_TOKEN:
        raise RuntimeError("APIFY_TOKEN missing in environment")

    clean_handles = [_clean_handle(h) for h in handles if h and h.strip()]
    if not clean_handles:
        return []

    payload = {
        "username": clean_handles,
        "resultsLimit": posts_per_account,
    }
    params = {"token": APIFY_TOKEN}

    async with httpx.AsyncClient(timeout=DEFAULT_TIMEOUT) as client:
        logger.info(f"Apify: scraping {clean_handles} limit={posts_per_account}")
        resp = await client.post(APIFY_ACTOR_URL, params=params, json=payload)
        resp.raise_for_status()
        data = resp.json()
        logger.info(f"Apify: received {len(data)} posts")
        return data
