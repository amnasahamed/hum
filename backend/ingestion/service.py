"""
Ingestion service: orchestrates Apify scrape -> Gemini analysis -> MongoDB store.
"""
import os
import logging
import uuid
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional

from .apify_client import scrape_accounts, _clean_handle
from .analyzer import analyze_post, download_image
from .storage import put_bytes as storage_put_bytes, is_ready as storage_ready, APP_NAME

logger = logging.getLogger(__name__)

POSTS_PER_ACCOUNT = int(os.environ.get("INGEST_POSTS_PER_ACCOUNT", "5"))

# City → (lat, lng) center for synthesizing event location when IG posts lack geotag.
CITY_CENTERS: Dict[str, tuple[float, float]] = {
    "bangalore": (12.9716, 77.5946),
    "bengaluru": (12.9716, 77.5946),
    "mumbai": (19.0760, 72.8777),
    "delhi": (28.6139, 77.2090),
    "goa": (15.2993, 74.1240),
    "kerala": (10.8505, 76.2711),
}

# IG category → Hum event type
EVENT_CATEGORY_MAP = {
    "cafe": "venue_spotlight",
    "hotel": "venue_spotlight",
    "stay": "venue_spotlight",
    "venue": "venue_spotlight",
    "event": "cultural_pick",
}

AUTO_CREATE_CATEGORIES = set(EVENT_CATEGORY_MAP.keys())


def _synthesize_event_location(location: str) -> tuple[float, float]:
    """Pick a lat/lng near the city center with small jitter (~500m)."""
    import random

    base = CITY_CENTERS.get(location.lower(), CITY_CENTERS["bangalore"])
    jitter_lat = random.uniform(-0.01, 0.01)
    jitter_lng = random.uniform(-0.01, 0.01)
    return base[0] + jitter_lat, base[1] + jitter_lng


def _make_event_title(analysis: Dict[str, Any], caption: str, account: str) -> str:
    summary = (analysis.get("summary") or "").strip()
    if summary:
        # first sentence, truncated
        first = summary.split(". ")[0].strip().rstrip(".")
        if len(first) > 80:
            first = first[:77] + "..."
        return first or f"@{account} pick"
    cap = (caption or "").strip().replace("\n", " ")
    if cap:
        return (cap[:77] + "...") if len(cap) > 80 else cap
    return f"@{account} pick"


async def _create_event_from_ig(db, post_doc: Dict[str, Any]) -> Optional[str]:
    """Create a Hum event from an ingested IG post. Returns event id or None."""
    category = (post_doc.get("category") or "").lower()
    if category not in AUTO_CREATE_CATEGORIES:
        return None
    event_type = EVENT_CATEGORY_MAP[category]
    lat, lng = _synthesize_event_location(post_doc.get("location") or "bangalore")
    now = datetime.now(timezone.utc)
    duration = 240  # 4 hours visibility
    vibe_tags = (post_doc.get("tags") or [])[:4]

    event_doc = {
        "_id": str(uuid.uuid4()),
        "title": _make_event_title(post_doc, post_doc.get("caption", ""), post_doc.get("account", "")),
        "type": event_type,
        "location": {"type": "Point", "coordinates": [lng, lat]},
        "address": (post_doc.get("location") or "").title() or None,
        "start_time": now,
        "duration_minutes": duration,
        "end_time": now + timedelta(minutes=duration),
        "max_people": None,
        "vibe_tags": vibe_tags,
        "host_id": f"ig:{post_doc.get('account', '')}",
        "host_name": f"@{post_doc.get('account', '')}",
        "is_live": True,
        "created_at": now,
        "status": "live",
        "attendee_ids": [],
        # Instagram source metadata
        "source": "instagram",
        "source_post_url": post_doc.get("post_url"),
        "ig_image_url": post_doc.get("image_url"),
        "ig_summary": post_doc.get("summary", ""),
    }
    try:
        await db.events.insert_one(event_doc)
        return event_doc["_id"]
    except Exception as e:
        logger.exception(f"Event auto-create failed for {post_doc.get('post_url')}: {e}")
        return None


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
        "events_created": 0,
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

        # Download image once; re-host to object storage; reuse bytes for analysis
        image_bytes: Optional[bytes] = None
        image_mime: str = "image/jpeg"
        rehosted_url: str = post["image_url"]
        if post["image_url"]:
            dl = await download_image(post["image_url"])
            if dl:
                image_bytes, image_mime = dl
                if storage_ready():
                    ext = "jpg" if image_mime == "image/jpeg" else image_mime.split("/")[-1]
                    storage_path = f"{APP_NAME}/ig/{uuid.uuid4()}.{ext}"
                    up = storage_put_bytes(storage_path, image_bytes, image_mime)
                    if up and up.get("path"):
                        rehosted_url = f"/api/media/{up['path']}"

        # Analyze image + caption (reuse bytes)
        analysis = await analyze_post(
            post["image_url"], post["caption"],
            image_bytes=image_bytes, image_mime=image_mime,
        )
        stats["analyzed"] += 1

        doc = {
            "_id": str(uuid.uuid4()),
            "post_url": post["post_url"],
            "account": post["account"],
            "location": location or "",
            "image_url": rehosted_url,
            "original_image_url": post["image_url"],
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
            # Auto-create Hum event if category matches
            event_id = await _create_event_from_ig(db, doc)
            if event_id:
                stats["events_created"] = stats.get("events_created", 0) + 1
                await db.ig_posts.update_one(
                    {"_id": doc["_id"]},
                    {"$set": {"linked_event_id": event_id}},
                )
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
