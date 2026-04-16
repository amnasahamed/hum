# Hum — Cultural Event Discovery App

## Original Problem Statement
Build a spontaneous cultural event discovery app for Bangalore. Travellers open it, share location, and see cultural events happening nearby right now.

## Architecture
- **Backend**: FastAPI (Python) on port 8001
- **Database**: MongoDB with 2dsphere geospatial index
- **Auth**: JWT (PyJWT) + bcrypt password hashing

## User Personas
- **Travellers/Explorers**: Discover nearby cultural events spontaneously
- **Event Hosts**: Create and manage cultural events (jam sessions, open mics, art walks, etc.)

## Core Requirements (Static)
- User auth (register/login/JWT)
- Event CRUD with geospatial queries
- Seed data with 15 Bangalore events
- Event types: jam_session, open_mic, art_walk, street_performance, workshop
- Vibe tags: chill, loud, free, ticketed, intimate, outdoor, indoor

## What's Been Implemented (Phase 1 — April 16, 2026)
- [x] MongoDB connection, 2dsphere index, unique email index
- [x] POST /api/auth/register — returns JWT
- [x] POST /api/auth/login — returns JWT
- [x] GET /api/auth/me — returns current user
- [x] GET /api/events/nearby — geospatial query with distance_meters
- [x] GET /api/events/happening-now — live/current events only
- [x] GET /api/events/{id} — full event detail
- [x] POST /api/events — create event (auth required)
- [x] PUT /api/events/{id}/checkin — host check-in (auth + host only)
- [x] DELETE /api/events/{id} — delete event (auth + host only)
- [x] 15 Bangalore seed events loaded on startup
- [x] Swagger docs at /api/docs
- [x] All 18 backend tests passing (100%)

## Prioritized Backlog
### P0 — Phase 2: Frontend
- Map-based event discovery UI
- Event cards with distance, vibe tags, status
- Auth screens (login/register)
- Create event form
- Host check-in flow

### P1 — Enhancement
- RSVP / attendee count
- Real-time event updates (WebSocket)
- Event search/filter by type and vibe tags
- User profiles

### P2 — Future
- Push notifications for nearby events
- Event ratings/reviews
- Social sharing
- Multi-city expansion beyond Bangalore
