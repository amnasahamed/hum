# Hum — Cultural Event Discovery App

## Original Problem Statement
Build a spontaneous cultural event discovery app for Bangalore. Travellers open it, share location, and see cultural events happening nearby right now.

## Architecture
- **Backend**: FastAPI on port 8001
- **Frontend**: React (CRA) on port 3000
- **Database**: MongoDB with 2dsphere geospatial index
- **Auth**: JWT (PyJWT) + bcrypt
- **Maps**: React Leaflet v5 + CartoDB dark tiles

## User Personas
- **Travellers**: Discover nearby cultural events spontaneously
- **Event Hosts**: Create and manage cultural events

## What's Been Implemented

### Phase 1 (Backend — April 16, 2026)
- [x] MongoDB with 2dsphere index + unique email index
- [x] Auth: register, login, me (JWT + bcrypt)
- [x] Events: nearby (geospatial), happening-now, detail, create, checkin, delete
- [x] 15 Bangalore seed events with demo user
- [x] Swagger docs at /api/docs
- [x] All 18 backend tests passing (100%)

### Phase 2 (Frontend — April 16, 2026)
- [x] Geolocation prompt with Bangalore fallback
- [x] Dark map (Leaflet + CartoDB dark tiles) with event markers
- [x] "Happening Now" horizontal strip with live event indicators
- [x] Event card feed sorted by distance with type icons, time labels, vibe tags
- [x] Event detail page with map, directions, host actions
- [x] Login/Register auth flow (JWT in localStorage)
- [x] Create Event form with map pin placement, type select, vibe tag toggles
- [x] Host check-in (sets event live) and delete functionality
- [x] Dark theme: #0F0F0F bg, amber #F59E0B primary, terracotta #C2703E secondary
- [x] DM Serif Display headings + DM Sans body fonts
- [x] Mobile-first responsive design

### Phase 2.1 (Discovery + Attendance Enhancements — April 16, 2026)
- [x] Discovery search by title, host, and address
- [x] Type filters and vibe-tag filters on the home feed and happening-now strip
- [x] RSVP tracking with attendee counts, spots left, and full-state handling
- [x] Event detail attendance panel with joined/hosting status
- [x] Share event actions: native share, WhatsApp deep link, and copy-link fallback
- [x] Added missing data-testid coverage for new discovery, share, and RSVP interactions
- [x] Verified backend + frontend regression coverage after the new feature batch

## Prioritized Backlog
### P0
- User verification and polish pass on real traveler/host usage
- Better empty states for no-location / no-live-event moments

### P1
- Real-time event updates (WebSocket)
- User profiles and hosting history
- Event ratings/reviews
- Push notifications for nearby events

### P2
- Social sharing expansion (Instagram story-friendly share cards)
- Multi-city expansion beyond Bangalore
- Image uploads for events
- Payment integration for ticketed events
