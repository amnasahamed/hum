from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Query
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os
import logging
import bcrypt
import jwt
import re
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field
from typing import List, Optional

# Ingestion module
from ingestion import routes as ingest_routes
from ingestion.scheduler import start_scheduler, stop_scheduler
from ingestion.storage import init_storage as init_object_storage, fetch_bytes as storage_fetch_bytes
from fastapi.responses import Response

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24

# FastAPI app
app = FastAPI(title="Hum API", description="Cultural Event Discovery API", docs_url="/api/docs", openapi_url="/api/openapi.json")
api_router = APIRouter(prefix="/api")


# ==================== Pydantic Models ====================

class RegisterRequest(BaseModel):
    display_name: str
    email: str
    password: str

class LoginRequest(BaseModel):
    email: str
    password: str

class EventCreate(BaseModel):
    title: str
    type: str
    lat: float
    lng: float
    address: Optional[str] = None
    start_time: str
    duration_minutes: int = 60
    max_people: Optional[int] = None
    vibe_tags: List[str] = []


# ==================== Auth Helpers ====================

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS),
        "type": "access"
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def extract_token_from_request(request: Request) -> Optional[str]:
    token = request.cookies.get("access_token")
    if token:
        return token
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header[7:]
    return None

async def resolve_user_from_token(token: str) -> dict:
    payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    if payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid token type")

    user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    return {
        "id": str(user["_id"]),
        "display_name": user["display_name"],
        "email": user["email"],
        "created_at": user["created_at"].isoformat() if isinstance(user["created_at"], datetime) else user["created_at"]
    }

async def get_current_user(request: Request) -> dict:
    token = extract_token_from_request(request)
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        return await resolve_user_from_token(token)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_optional_user(request: Request) -> Optional[dict]:
    token = extract_token_from_request(request)
    if not token:
        return None
    try:
        return await resolve_user_from_token(token)
    except Exception:
        return None


# ==================== Auth Endpoints ====================

@api_router.post("/auth/register")
async def register(req: RegisterRequest):
    email = req.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    password_hash = hash_password(req.password)
    user_doc = {
        "display_name": req.display_name,
        "email": email,
        "password_hash": password_hash,
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)

    token = create_access_token(user_id, email)
    return {
        "token": token,
        "user": {
            "id": user_id,
            "display_name": req.display_name,
            "email": email,
            "created_at": user_doc["created_at"].isoformat()
        }
    }

@api_router.post("/auth/login")
async def login(req: LoginRequest):
    email = req.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if not verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    user_id = str(user["_id"])
    token = create_access_token(user_id, email)
    return {
        "token": token,
        "user": {
            "id": user_id,
            "display_name": user["display_name"],
            "email": user["email"],
            "created_at": user["created_at"].isoformat() if isinstance(user["created_at"], datetime) else user["created_at"]
        }
    }

@api_router.get("/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    return user


# ==================== Event Helpers ====================

VALID_EVENT_TYPES = ["jam_session", "open_mic", "art_walk", "street_performance", "workshop", "venue_spotlight", "cultural_pick"]
VALID_VIBE_TAGS = ["chill", "loud", "free", "ticketed", "intimate", "outdoor", "indoor"]

def parse_vibe_tags(vibe_tags: Optional[str]) -> List[str]:
    if not vibe_tags:
        return []
    parsed_tags = [tag.strip() for tag in vibe_tags.split(",") if tag.strip()]
    for tag in parsed_tags:
        if tag not in VALID_VIBE_TAGS:
            raise HTTPException(status_code=400, detail=f"Invalid vibe tag: {tag}. Must be one of: {VALID_VIBE_TAGS}")
    return parsed_tags

def build_event_match(now: datetime, live_only: bool, search: Optional[str], event_type: Optional[str], vibe_tags: Optional[str]) -> dict:
    if event_type and event_type not in VALID_EVENT_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid event type. Must be one of: {VALID_EVENT_TYPES}")

    conditions = []
    if live_only:
        conditions.append({
            "$or": [
                {"start_time": {"$lte": now}, "end_time": {"$gt": now}},
                {"is_live": True, "end_time": {"$gt": now}}
            ]
        })
        conditions.append({"status": {"$ne": "ended"}})
    else:
        conditions.append({"end_time": {"$gt": now}, "status": {"$ne": "ended"}})

    if event_type:
        conditions.append({"type": event_type})

    selected_tags = parse_vibe_tags(vibe_tags)
    if selected_tags:
        conditions.append({"vibe_tags": {"$in": selected_tags}})

    if search and search.strip():
        safe_search = re.escape(search.strip())
        regex = {"$regex": safe_search, "$options": "i"}
        conditions.append({
            "$or": [
                {"title": regex},
                {"address": regex},
                {"host_name": regex}
            ]
        })

    return conditions[0] if len(conditions) == 1 else {"$and": conditions}

def format_event(event: dict, distance: float = None, current_user_id: Optional[str] = None) -> dict:
    attendee_ids = [str(attendee_id) for attendee_id in event.get("attendee_ids", [])]
    attendee_count = len(attendee_ids)
    max_people = event.get("max_people")
    result = {
        "id": str(event["_id"]),
        "title": event["title"],
        "type": event["type"],
        "location": event["location"],
        "address": event.get("address"),
        "start_time": event["start_time"].isoformat() if isinstance(event["start_time"], datetime) else event["start_time"],
        "duration_minutes": event["duration_minutes"],
        "end_time": event["end_time"].isoformat() if isinstance(event["end_time"], datetime) else event["end_time"],
        "max_people": event.get("max_people"),
        "vibe_tags": event.get("vibe_tags", []),
        "host_id": str(event["host_id"]),
        "host_name": event["host_name"],
        "is_live": event.get("is_live", False),
        "created_at": event["created_at"].isoformat() if isinstance(event["created_at"], datetime) else event["created_at"],
        "status": event.get("status", "upcoming"),
        "attendee_count": attendee_count,
        "spots_left": max(max_people - attendee_count, 0) if max_people is not None else None,
        "is_full": max_people is not None and attendee_count >= max_people,
        "has_joined": current_user_id in attendee_ids if current_user_id else False,
        "source": event.get("source", "user"),
        "source_post_url": event.get("source_post_url"),
        "ig_image_url": event.get("ig_image_url"),
        "ig_summary": event.get("ig_summary"),
    }
    if distance is not None:
        result["distance_meters"] = round(distance, 1)
    return result

def ensure_utc_datetime(value) -> datetime:
    if isinstance(value, str):
        value = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


# ==================== Event Endpoints ====================

@api_router.get("/events/nearby")
async def get_nearby_events(
    request: Request,
    lat: float = Query(..., description="Latitude"),
    lng: float = Query(..., description="Longitude"),
    radius: int = Query(default=5000, description="Radius in meters"),
    limit: int = Query(default=50, description="Max results"),
    search: Optional[str] = Query(default=None, description="Search title, host, or address"),
    event_type: Optional[str] = Query(default=None, description="Filter by event type"),
    vibe_tags: Optional[str] = Query(default=None, description="Comma separated vibe tags")
):
    now = datetime.now(timezone.utc)
    current_user = await get_optional_user(request)
    match_filter = build_event_match(now, False, search, event_type, vibe_tags)

    pipeline = [
        {
            "$geoNear": {
                "near": {"type": "Point", "coordinates": [lng, lat]},
                "distanceField": "distance_meters",
                "maxDistance": radius,
                "spherical": True
            }
        },
        {"$match": match_filter},
        {"$sort": {"distance_meters": 1, "start_time": 1}},
        {"$limit": limit}
    ]

    events = []
    async for doc in db.events.aggregate(pipeline):
        events.append(format_event(doc, doc.get("distance_meters"), current_user["id"] if current_user else None))

    return events

@api_router.get("/events/happening-now")
async def get_happening_now(
    request: Request,
    lat: float = Query(..., description="Latitude"),
    lng: float = Query(..., description="Longitude"),
    radius: int = Query(default=5000, description="Radius in meters"),
    search: Optional[str] = Query(default=None, description="Search title, host, or address"),
    event_type: Optional[str] = Query(default=None, description="Filter by event type"),
    vibe_tags: Optional[str] = Query(default=None, description="Comma separated vibe tags")
):
    now = datetime.now(timezone.utc)
    current_user = await get_optional_user(request)
    match_filter = build_event_match(now, True, search, event_type, vibe_tags)

    pipeline = [
        {
            "$geoNear": {
                "near": {"type": "Point", "coordinates": [lng, lat]},
                "distanceField": "distance_meters",
                "maxDistance": radius,
                "spherical": True
            }
        },
        {"$match": match_filter},
        {"$sort": {"distance_meters": 1}}
    ]

    events = []
    async for doc in db.events.aggregate(pipeline):
        events.append(format_event(doc, doc.get("distance_meters"), current_user["id"] if current_user else None))

    return events

@api_router.get("/events/{event_id}")
async def get_event(event_id: str, request: Request):
    current_user = await get_optional_user(request)
    # Support both ObjectId (user-created) and UUID string (IG-ingested) _ids
    query_ids: list = [event_id]
    try:
        query_ids.append(ObjectId(event_id))
    except Exception:
        pass

    event = await db.events.find_one({"_id": {"$in": query_ids}})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    return format_event(event, current_user_id=current_user["id"] if current_user else None)

@api_router.post("/events")
async def create_event(req: EventCreate, request: Request):
    user = await get_current_user(request)

    if req.type not in VALID_EVENT_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid event type. Must be one of: {VALID_EVENT_TYPES}")

    for tag in req.vibe_tags:
        if tag not in VALID_VIBE_TAGS:
            raise HTTPException(status_code=400, detail=f"Invalid vibe tag: {tag}. Must be one of: {VALID_VIBE_TAGS}")

    start_time = datetime.fromisoformat(req.start_time.replace("Z", "+00:00"))
    end_time = start_time + timedelta(minutes=req.duration_minutes)

    event_doc = {
        "title": req.title,
        "type": req.type,
        "location": {
            "type": "Point",
            "coordinates": [req.lng, req.lat]
        },
        "address": req.address,
        "start_time": start_time,
        "duration_minutes": req.duration_minutes,
        "end_time": end_time,
        "max_people": req.max_people,
        "vibe_tags": req.vibe_tags,
        "attendee_ids": [],
        "host_id": ObjectId(user["id"]),
        "host_name": user["display_name"],
        "is_live": False,
        "created_at": datetime.now(timezone.utc),
        "status": "upcoming"
    }

    result = await db.events.insert_one(event_doc)
    event_doc["_id"] = result.inserted_id

    return format_event(event_doc, current_user_id=user["id"])

@api_router.put("/events/{event_id}/checkin")
async def checkin_event(event_id: str, request: Request):
    user = await get_current_user(request)

    try:
        oid = ObjectId(event_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid event ID")

    event = await db.events.find_one({"_id": oid})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if str(event["host_id"]) != user["id"]:
        raise HTTPException(status_code=403, detail="Only the host can check in")

    await db.events.update_one(
        {"_id": oid},
        {"$set": {"is_live": True, "status": "live"}}
    )

    event["is_live"] = True
    event["status"] = "live"
    return format_event(event, current_user_id=user["id"])

@api_router.put("/events/{event_id}/rsvp")
async def rsvp_event(event_id: str, request: Request):
    user = await get_current_user(request)

    try:
        oid = ObjectId(event_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid event ID")

    event = await db.events.find_one({"_id": oid})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if str(event["host_id"]) == user["id"]:
        raise HTTPException(status_code=400, detail="Hosts can't RSVP to their own events")

    attendee_ids = [str(attendee_id) for attendee_id in event.get("attendee_ids", [])]
    if user["id"] not in attendee_ids:
        if ensure_utc_datetime(event["end_time"]) <= datetime.now(timezone.utc) or event.get("status") == "ended":
            raise HTTPException(status_code=400, detail="This event has already ended")
        if event.get("max_people") is not None and len(attendee_ids) >= event["max_people"]:
            raise HTTPException(status_code=400, detail="This event is full")
        await db.events.update_one({"_id": oid}, {"$addToSet": {"attendee_ids": ObjectId(user["id"])}})

    updated_event = await db.events.find_one({"_id": oid})
    return format_event(updated_event, current_user_id=user["id"])

@api_router.delete("/events/{event_id}/rsvp")
async def cancel_rsvp(event_id: str, request: Request):
    user = await get_current_user(request)

    try:
        oid = ObjectId(event_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid event ID")

    event = await db.events.find_one({"_id": oid})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    await db.events.update_one({"_id": oid}, {"$pull": {"attendee_ids": ObjectId(user["id"])}})
    updated_event = await db.events.find_one({"_id": oid})
    return format_event(updated_event, current_user_id=user["id"])

@api_router.delete("/events/{event_id}")
async def delete_event(event_id: str, request: Request):
    user = await get_current_user(request)

    try:
        oid = ObjectId(event_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid event ID")

    event = await db.events.find_one({"_id": oid})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if str(event["host_id"]) != user["id"]:
        raise HTTPException(status_code=403, detail="Only the host can delete this event")

    await db.events.delete_one({"_id": oid})
    return {"message": "Event deleted successfully"}


# ==================== Profile Endpoints ====================

@api_router.get("/users/{user_id}")
async def get_user_profile(user_id: str, request: Request):
    """Public user profile: display name, hosting history, attending count."""
    current = await get_optional_user(request)

    # find the user
    try:
        uoid = ObjectId(user_id)
        user_doc = await db.users.find_one({"_id": uoid}, {"password_hash": 0})
    except Exception:
        user_doc = None

    if not user_doc:
        raise HTTPException(status_code=404, detail="User not found")

    # Events hosted by this user (match both ObjectId and string form)
    host_filter = {"$or": [{"host_id": uoid}, {"host_id": user_id}]}
    hosted_cursor = db.events.find(host_filter).sort("created_at", -1).limit(50)
    hosted = [format_event(e, current_user_id=current["id"] if current else None) async for e in hosted_cursor]

    # Events this user has RSVP'd to
    rsvp_cursor = db.events.find({"attendee_ids": user_id}).sort("start_time", -1).limit(50)
    rsvps = [format_event(e, current_user_id=current["id"] if current else None) async for e in rsvp_cursor]

    return {
        "id": str(user_doc["_id"]),
        "display_name": user_doc.get("display_name", ""),
        "email": user_doc.get("email", "") if current and str(user_doc["_id"]) == current["id"] else None,
        "created_at": user_doc.get("created_at").isoformat() if isinstance(user_doc.get("created_at"), datetime) else user_doc.get("created_at"),
        "hosted_count": len(hosted),
        "attended_count": len(rsvps),
        "hosted_events": hosted,
        "attending_events": rsvps,
    }


@api_router.get("/users/me/rsvps")
async def get_my_rsvps(request: Request):
    user = await get_current_user(request)
    cursor = db.events.find({"attendee_ids": user["id"]}).sort("start_time", -1).limit(100)
    events = [format_event(e, current_user_id=user["id"]) async for e in cursor]
    return {"count": len(events), "events": events}


@api_router.get("/hosts/{handle}")
async def get_host_profile(handle: str, request: Request):
    """Profile for an Instagram-sourced host (handle without '@')."""
    current = await get_optional_user(request)
    clean = handle.lstrip("@")
    host_name = f"@{clean}"

    events_cursor = db.events.find({"host_name": host_name}).sort("created_at", -1).limit(100)
    events = [format_event(e, current_user_id=current["id"] if current else None) async for e in events_cursor]

    posts_cursor = db.ig_posts.find({"account": clean}, {"_id": 0}).sort("ingested_at", -1).limit(50)
    posts = [p async for p in posts_cursor]

    if not events and not posts:
        raise HTTPException(status_code=404, detail="Host not found")

    return {
        "handle": clean,
        "display_name": host_name,
        "source": "instagram",
        "event_count": len(events),
        "post_count": len(posts),
        "events": events,
        "posts": posts,
    }


# ==================== Seed Data ====================

async def seed_data():
    """Seed the database with demo data if events collection is empty."""
    event_count = await db.events.count_documents({})
    if event_count > 0:
        logger.info(f"Database already has {event_count} events, skipping seed.")
        return

    logger.info("Seeding database with demo data...")

    # Create or get demo host user
    demo_email = "demo@hum.app"
    demo_password = "demo1234"

    existing_user = await db.users.find_one({"email": demo_email})
    if existing_user:
        host_id = existing_user["_id"]
    else:
        user_doc = {
            "display_name": "Hum Team",
            "email": demo_email,
            "password_hash": hash_password(demo_password),
            "created_at": datetime.now(timezone.utc)
        }
        result = await db.users.insert_one(user_doc)
        host_id = result.inserted_id

    host_name = "Hum Team"
    now = datetime.now(timezone.utc)

    events = [
        # === HAPPENING NOW (started 15-45 mins ago, is_live=True) ===
        {
            "title": "Acoustic Jam Session at Indiranagar",
            "type": "jam_session",
            "location": {"type": "Point", "coordinates": [77.6408, 12.9784]},
            "address": "100 Feet Road, Indiranagar, Bangalore",
            "start_time": now - timedelta(minutes=30),
            "duration_minutes": 120,
            "max_people": 25,
            "vibe_tags": ["chill", "indoor", "free"],
            "status": "live",
            "is_live": True
        },
        {
            "title": "Poetry Open Mic Night",
            "type": "open_mic",
            "location": {"type": "Point", "coordinates": [77.6245, 12.9352]},
            "address": "Koramangala 5th Block, Bangalore",
            "start_time": now - timedelta(minutes=15),
            "duration_minutes": 90,
            "max_people": 40,
            "vibe_tags": ["intimate", "indoor", "free"],
            "status": "live",
            "is_live": True
        },
        {
            "title": "MG Road Heritage Art Walk",
            "type": "art_walk",
            "location": {"type": "Point", "coordinates": [77.6045, 12.9758]},
            "address": "MG Road Metro Station, Bangalore",
            "start_time": now - timedelta(minutes=45),
            "duration_minutes": 120,
            "max_people": 15,
            "vibe_tags": ["chill", "outdoor", "ticketed"],
            "status": "live",
            "is_live": True
        },
        {
            "title": "Cubbon Park Folk Dance Show",
            "type": "street_performance",
            "location": {"type": "Point", "coordinates": [77.5929, 12.9763]},
            "address": "Cubbon Park Bandstand, Bangalore",
            "start_time": now - timedelta(minutes=20),
            "duration_minutes": 60,
            "max_people": None,
            "vibe_tags": ["loud", "outdoor", "free"],
            "status": "live",
            "is_live": True
        },
        {
            "title": "Pottery Workshop in Malleshwaram",
            "type": "workshop",
            "location": {"type": "Point", "coordinates": [77.5685, 12.9972]},
            "address": "Sampige Road, Malleshwaram, Bangalore",
            "start_time": now - timedelta(minutes=40),
            "duration_minutes": 150,
            "max_people": 10,
            "vibe_tags": ["chill", "indoor", "ticketed", "intimate"],
            "status": "live",
            "is_live": True
        },
        # === STARTING SOON (15-45 mins from now) ===
        {
            "title": "Blues & Jazz Evening at Church Street",
            "type": "jam_session",
            "location": {"type": "Point", "coordinates": [77.6070, 12.9756]},
            "address": "Church Street, Bangalore",
            "start_time": now + timedelta(minutes=15),
            "duration_minutes": 120,
            "max_people": 30,
            "vibe_tags": ["chill", "indoor", "ticketed"],
            "status": "upcoming",
            "is_live": False
        },
        {
            "title": "Stand-up Comedy Open Mic",
            "type": "open_mic",
            "location": {"type": "Point", "coordinates": [77.5856, 12.9068]},
            "address": "JP Nagar 4th Phase, Bangalore",
            "start_time": now + timedelta(minutes=30),
            "duration_minutes": 90,
            "max_people": 50,
            "vibe_tags": ["loud", "indoor", "ticketed"],
            "status": "upcoming",
            "is_live": False
        },
        {
            "title": "Lalbagh Botanical Art Walk",
            "type": "art_walk",
            "location": {"type": "Point", "coordinates": [77.5848, 12.9507]},
            "address": "Lalbagh Main Gate, Bangalore",
            "start_time": now + timedelta(minutes=20),
            "duration_minutes": 90,
            "max_people": 20,
            "vibe_tags": ["chill", "outdoor", "free"],
            "status": "upcoming",
            "is_live": False
        },
        {
            "title": "Brigade Road Mime & Street Act",
            "type": "street_performance",
            "location": {"type": "Point", "coordinates": [77.6077, 12.9726]},
            "address": "Brigade Road, Bangalore",
            "start_time": now + timedelta(minutes=45),
            "duration_minutes": 60,
            "max_people": None,
            "vibe_tags": ["loud", "outdoor", "free"],
            "status": "upcoming",
            "is_live": False
        },
        {
            "title": "Carnatic Music Workshop",
            "type": "workshop",
            "location": {"type": "Point", "coordinates": [77.7500, 12.9698]},
            "address": "ITPL Road, Whitefield, Bangalore",
            "start_time": now + timedelta(minutes=35),
            "duration_minutes": 120,
            "max_people": 12,
            "vibe_tags": ["intimate", "indoor", "ticketed"],
            "status": "upcoming",
            "is_live": False
        },
        # === UPCOMING (1-3 hours from now) ===
        {
            "title": "Indie Band Jam at HSR Layout",
            "type": "jam_session",
            "location": {"type": "Point", "coordinates": [77.6389, 12.9116]},
            "address": "27th Main, HSR Layout, Bangalore",
            "start_time": now + timedelta(hours=1),
            "duration_minutes": 120,
            "max_people": 35,
            "vibe_tags": ["loud", "indoor", "ticketed"],
            "status": "upcoming",
            "is_live": False
        },
        {
            "title": "Kannada Storytelling Open Mic",
            "type": "open_mic",
            "location": {"type": "Point", "coordinates": [77.5838, 12.9250]},
            "address": "Jayanagar 4th Block, Bangalore",
            "start_time": now + timedelta(hours=1, minutes=30),
            "duration_minutes": 90,
            "max_people": 30,
            "vibe_tags": ["intimate", "indoor", "free"],
            "status": "upcoming",
            "is_live": False
        },
        {
            "title": "Urban Sketching Workshop",
            "type": "workshop",
            "location": {"type": "Point", "coordinates": [77.5963, 13.1007]},
            "address": "Yelahanka New Town, Bangalore",
            "start_time": now + timedelta(hours=2),
            "duration_minutes": 180,
            "max_people": 8,
            "vibe_tags": ["chill", "outdoor", "ticketed", "intimate"],
            "status": "upcoming",
            "is_live": False
        },
        {
            "title": "UB City Sculpture & Street Art Walk",
            "type": "art_walk",
            "location": {"type": "Point", "coordinates": [77.5946, 12.9716]},
            "address": "UB City Mall, Vittal Mallya Road, Bangalore",
            "start_time": now + timedelta(hours=2, minutes=30),
            "duration_minutes": 90,
            "max_people": 20,
            "vibe_tags": ["chill", "outdoor", "free"],
            "status": "upcoming",
            "is_live": False
        },
        {
            "title": "Dhol & Drums at Palace Grounds",
            "type": "street_performance",
            "location": {"type": "Point", "coordinates": [77.5921, 12.9988]},
            "address": "Bangalore Palace Grounds, Bangalore",
            "start_time": now + timedelta(hours=3),
            "duration_minutes": 60,
            "max_people": None,
            "vibe_tags": ["loud", "outdoor", "free"],
            "status": "upcoming",
            "is_live": False
        }
    ]

    # Add common fields to all events
    for event in events:
        event["host_id"] = host_id
        event["host_name"] = host_name
        event["end_time"] = event["start_time"] + timedelta(minutes=event["duration_minutes"])
        event["created_at"] = datetime.now(timezone.utc)
        event["attendee_ids"] = []

    await db.events.insert_many(events)
    logger.info(f"Seeded {len(events)} events and demo user successfully.")

    # Write test credentials
    creds_path = Path("/app/memory/test_credentials.md")
    creds_path.parent.mkdir(parents=True, exist_ok=True)
    creds_path.write_text(
        "# Hum App Test Credentials\n\n"
        "## Demo Host User\n"
        f"- Email: {demo_email}\n"
        f"- Password: {demo_password}\n"
        "- Role: host\n\n"
        "## Auth Endpoints\n"
        "- POST /api/auth/register\n"
        "- POST /api/auth/login\n"
        "- GET /api/auth/me\n\n"
        "## Event Endpoints\n"
        "- GET /api/events/nearby?lat=12.9716&lng=77.5946&radius=5000\n"
        "- GET /api/events/happening-now?lat=12.9716&lng=77.5946&radius=5000\n"
        "- GET /api/events/{id}\n"
        "- POST /api/events (auth required)\n"
        "- PUT /api/events/{id}/rsvp (auth required)\n"
        "- DELETE /api/events/{id}/rsvp (auth required)\n"
        "- PUT /api/events/{id}/checkin (auth required, host only)\n"
        "- DELETE /api/events/{id} (auth required, host only)\n"
    )


# ==================== Startup / Shutdown ====================

@app.on_event("startup")
async def startup():
    # Create indexes
    await db.users.create_index("email", unique=True)
    await db.events.create_index([("location", "2dsphere")])
    # Ingestion indexes
    await db.ig_accounts.create_index([("handle", 1), ("location", 1)], unique=True)
    await db.ig_posts.create_index("post_url", unique=True)
    await db.ig_posts.create_index("location")
    await db.ig_posts.create_index("category")
    await db.ig_posts.create_index("tags")
    logger.info("MongoDB indexes created.")

    # Seed data
    await seed_data()

    # Initialize object storage (non-fatal if it fails)
    init_object_storage()

    # Start ingestion scheduler
    ingest_routes.set_db(db)
    start_scheduler(db)

@app.on_event("shutdown")
async def shutdown():
    stop_scheduler()
    client.close()


# Include router
api_router.include_router(ingest_routes.router)


# Public media serving (for re-hosted IG images). No auth — IG content is public.
@api_router.get("/media/{path:path}")
async def serve_media(path: str):
    result = storage_fetch_bytes(path)
    if not result:
        raise HTTPException(status_code=404, detail="Media not found")
    data, content_type = result
    # Cache in browser for 7 days
    return Response(content=data, media_type=content_type, headers={"Cache-Control": "public, max-age=604800"})


app.include_router(api_router)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)
