"""
FastAPI router for Instagram ingestion endpoints.
Mounted under /api/ingest via the main server.
"""
import logging
from datetime import datetime, timezone
from typing import List, Optional
import uuid

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from .service import run_ingest, ingest_by_location
from .apify_client import _clean_handle

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/ingest", tags=["ingestion"])


# ---------- Pydantic Schemas ----------

class AddAccountRequest(BaseModel):
    handle: str = Field(..., description="Instagram handle, with or without @")
    location: str = Field(..., description="City/area the account represents")


class AddAccountsBulkRequest(BaseModel):
    accounts: List[str]
    location: str


class ScrapeRequest(BaseModel):
    accounts: Optional[List[str]] = None
    location: Optional[str] = None


# ---------- Injected at server startup ----------
# We receive `db` via dependency — set in server.py after import.

_db_ref = {"db": None}


def set_db(db):
    _db_ref["db"] = db


def get_db():
    db = _db_ref["db"]
    if db is None:
        raise RuntimeError("Ingestion db not initialized")
    return db


# ---------- Routes ----------

@router.post("/add-account")
async def add_account(req: AddAccountRequest):
    db = get_db()
    handle = _clean_handle(req.handle)
    location = req.location.strip().lower()
    if not handle or not location:
        raise HTTPException(status_code=400, detail="handle and location required")

    doc = {
        "_id": str(uuid.uuid4()),
        "handle": handle,
        "location": location,
        "added_at": datetime.now(timezone.utc).isoformat(),
        "last_scraped_at": None,
    }
    # upsert by (handle, location)
    existing = await db.ig_accounts.find_one(
        {"handle": handle, "location": location}, {"_id": 0}
    )
    if existing:
        return {"status": "exists", "handle": handle, "location": location}

    await db.ig_accounts.insert_one(doc)
    return {"status": "added", "handle": handle, "location": location}


@router.post("/add-accounts")
async def add_accounts_bulk(req: AddAccountsBulkRequest):
    db = get_db()
    location = req.location.strip().lower()
    results = {"added": [], "skipped": []}
    for raw in req.accounts:
        handle = _clean_handle(raw)
        if not handle:
            continue
        existing = await db.ig_accounts.find_one(
            {"handle": handle, "location": location}, {"_id": 0}
        )
        if existing:
            results["skipped"].append(handle)
            continue
        await db.ig_accounts.insert_one(
            {
                "_id": str(uuid.uuid4()),
                "handle": handle,
                "location": location,
                "added_at": datetime.now(timezone.utc).isoformat(),
                "last_scraped_at": None,
            }
        )
        results["added"].append(handle)
    return results


@router.get("/accounts")
async def list_accounts(location: Optional[str] = Query(None)):
    db = get_db()
    query = {}
    if location:
        query["location"] = location.lower()
    cursor = db.ig_accounts.find(query, {"_id": 0}).sort("added_at", -1)
    return {"accounts": [doc async for doc in cursor]}


@router.delete("/accounts")
async def delete_account(handle: str, location: str):
    db = get_db()
    res = await db.ig_accounts.delete_one(
        {"handle": _clean_handle(handle), "location": location.lower()}
    )
    return {"deleted": res.deleted_count}


@router.post("/scrape")
async def scrape(req: ScrapeRequest):
    """
    Trigger a scrape+analyze+ingest run.
    - If `accounts` provided, uses them (location optional for tagging).
    - Else if `location` provided, uses all accounts registered for that location.
    """
    db = get_db()
    if req.accounts:
        return await run_ingest(db, req.accounts, location=(req.location or "").lower() or None)
    if req.location:
        return await ingest_by_location(db, req.location)
    raise HTTPException(status_code=400, detail="Provide `accounts` or `location`")


@router.get("/scrape")
async def scrape_get(location: str = Query(...)):
    """Convenience GET variant: /api/ingest/scrape?location=bangalore"""
    db = get_db()
    return await ingest_by_location(db, location)


@router.get("/posts")
async def list_posts(
    location: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    tags: Optional[str] = Query(None, description="comma-separated"),
    account: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
):
    db = get_db()
    query = {}
    if location:
        query["location"] = location.lower()
    if category:
        query["category"] = category.lower()
    if account:
        query["account"] = _clean_handle(account)
    if tags:
        tag_list = [t.strip().lower() for t in tags.split(",") if t.strip()]
        if tag_list:
            query["tags"] = {"$in": tag_list}

    cursor = (
        db.ig_posts.find(query, {"_id": 0})
        .sort("ingested_at", -1)
        .limit(limit)
    )
    posts = [doc async for doc in cursor]
    return {"count": len(posts), "posts": posts}


@router.get("/stats")
async def stats():
    db = get_db()
    total_accounts = await db.ig_accounts.count_documents({})
    total_posts = await db.ig_posts.count_documents({})
    # breakdown by location
    pipeline = [{"$group": {"_id": "$location", "count": {"$sum": 1}}}]
    by_loc = {doc["_id"]: doc["count"] async for doc in db.ig_posts.aggregate(pipeline)}
    return {
        "accounts": total_accounts,
        "posts": total_posts,
        "posts_by_location": by_loc,
    }
