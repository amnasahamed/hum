"""
Ingestion service: orchestrates Apify scrape -> Gemini analysis -> MongoDB store.
"""
import os
import logging
import uuid
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional

from .apify_client import scrape_accounts, _clean_handle
from .analyzer import analyze_post

logger = logging.getLogger(__name__)

POSTS_PER_ACCOUNT = int(os.environ.get("INGEST_POSTS_PER_ACCOUNT", "5"))


def _normalize_post(raw: Dict[str, Any]) -> Dict[str, Any]:
    """Extract a consistent shape from an Apify Instagram post record."""
    image_url = (
        raw.get("displayUrl")
        or raw.get("imageUrl")
        or (raw.get("images") or [None])[0]
        or ""
    )
    return {
        "post_url": raw.get("url") or raw.get("postUrl") or "",
        "account": raw.get("ownerUsername") or raw.get("username") or "",
        "image_url": image_url,
        "caption": raw.get("caption") or "",
        "timestamp": raw.get("timestamp") or "",
        "likes": raw.get("likesCount") or 0,
        "comments": raw.get("commentsCount") or 0,
        "post_type": raw.get("type") or "",
    }


async def run_ingest(
    db,
    handles: List[str],
    location: Optional[str] = None,
    posts_per_account: int = POSTS_PER_ACCOUNT,
) -> Dict[str, Any]:
    """
    Scrape handles, analyze each post, upsert into db.ig_posts.
    Returns summary { scraped, analyzed, new_inserted, skipped_duplicates, errors }.
    """
    stats = {
        "scraped": 0,
        "analyzed": 0,
        "new_inserted": 0,
        "skipped_duplicates": 0,
        "errors": 0,
        "handles": [_clean_handle(h) for h in handles],
    }

    if not handles:
        return stats

    try:
        raw_posts = await scrape_accounts(handles, posts_per_account=posts_per_account)
    except Exception as e:
        logger.exception(f"Apify scrape failed: {e}")
        stats["errors"] += 1
        return stats

    stats["scraped"] = len(raw_posts)

    for raw in raw_posts:
        post = _normalize_post(raw)
        if not post["post_url"]:
            stats["errors"] += 1
            continue

        # Deduplicate by post_url
        existing = await db.ig_posts.find_one({"post_url": post["post_url"]}, {"_id": 1})
        if existing:
            stats["skipped_duplicates"] += 1
            continue

        # Analyze image + caption
        analysis = await analyze_post(post["image_url"], post["caption"])
        stats["analyzed"] += 1

        doc = {
            "_id": str(uuid.uuid4()),
            "post_url": post["post_url"],
            "account": post["account"],
            "location": location or "",
            "image_url": post["image_url"],
            "caption": post["caption"],
            "summary": analysis.get("summary", ""),
            "category": analysis.get("category", "other"),
            "vibe": analysis.get("vibe", "other"),
            "content_type": analysis.get("content_type", "other"),
            "scene": analysis.get("scene", ""),
            "objects": analysis.get("objects", []),
            "tags": [t.lower() for t in analysis.get("tags", []) if isinstance(t, str)],
            "timestamp": post["timestamp"],
            "likes": post["likes"],
            "comments": post["comments"],
            "post_type": post["post_type"],
            "ingested_at": datetime.now(timezone.utc).isoformat(),
        }

        try:
            await db.ig_posts.insert_one(doc)
            stats["new_inserted"] += 1
        except Exception as e:
            logger.exception(f"Insert failed for {post['post_url']}: {e}")
            stats["errors"] += 1

    # Update last_scraped_at on accounts
    now_iso = datetime.now(timezone.utc).isoformat()
    for handle in stats["handles"]:
        await db.ig_accounts.update_one(
            {"handle": handle},
            {"$set": {"last_scraped_at": now_iso}},
        )

    logger.info(f"Ingest run complete: {stats}")
    return stats


async def ingest_by_location(db, location: str) -> Dict[str, Any]:
    """Fetch all accounts mapped to `location` and run ingest on them."""
    cursor = db.ig_accounts.find(
        {"location": location.lower()}, {"_id": 0, "handle": 1}
    )
    handles = [doc["handle"] async for doc in cursor]
    if not handles:
        return {"scraped": 0, "analyzed": 0, "new_inserted": 0, "skipped_duplicates": 0, "errors": 0, "handles": [], "message": f"No accounts registered for '{location}'"}
    return await run_ingest(db, handles, location=location.lower())


async def ingest_all(db) -> Dict[str, Any]:
    """Ingest all accounts grouped by location. Used by scheduler."""
    # Group handles per location
    cursor = db.ig_accounts.find({}, {"_id": 0, "handle": 1, "location": 1})
    by_loc: Dict[str, List[str]] = {}
    async for doc in cursor:
        loc = doc.get("location", "")
        by_loc.setdefault(loc, []).append(doc["handle"])

    overall = {"runs": [], "total_new": 0}
    for loc, handles in by_loc.items():
        r = await run_ingest(db, handles, location=loc)
        overall["runs"].append({"location": loc, **r})
        overall["total_new"] += r.get("new_inserted", 0)
    return overall
