# Hum App Auth Testing Playbook

## Step 1: MongoDB Verification
```bash
mongosh test_database
db.users.find({}).pretty()
db.users.getIndexes()
db.events.getIndexes()
db.events.countDocuments({})
```
Verify: bcrypt hash starts with `$2b$`, unique index on users.email, 2dsphere index on events.location.

## Step 2: Auth API Testing

### Register
```bash
curl -X POST http://localhost:8001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"display_name":"Test User","email":"test@example.com","password":"test1234"}'
```

### Login (demo user)
```bash
curl -X POST http://localhost:8001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@hum.app","password":"demo1234"}'
```
Should return `{"token": "...", "user": {...}}`

### Get Current User
```bash
TOKEN=<token_from_login>
curl -H "Authorization: Bearer $TOKEN" http://localhost:8001/api/auth/me
```

## Step 3: Event API Testing

### Nearby Events (centered on Bangalore)
```bash
curl "http://localhost:8001/api/events/nearby?lat=12.9716&lng=77.5946&radius=50000"
```

### Happening Now
```bash
curl "http://localhost:8001/api/events/happening-now?lat=12.9716&lng=77.5946&radius=50000"
```

### Create Event (auth required)
```bash
curl -X POST http://localhost:8001/api/events \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"title":"Test Event","type":"jam_session","lat":12.9716,"lng":77.5946,"start_time":"2026-02-01T18:00:00+00:00","duration_minutes":60,"vibe_tags":["chill","indoor"]}'
```

### Check-in (auth required, must be host)
```bash
curl -X PUT http://localhost:8001/api/events/<EVENT_ID>/checkin \
  -H "Authorization: Bearer $TOKEN"
```

### Delete Event (auth required, must be host)
```bash
curl -X DELETE http://localhost:8001/api/events/<EVENT_ID> \
  -H "Authorization: Bearer $TOKEN"
```

## Credentials
- Demo user: demo@hum.app / demo1234
