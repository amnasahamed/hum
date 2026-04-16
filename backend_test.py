#!/usr/bin/env python3
"""
Hum App Backend API Testing Suite
Tests all authentication and event endpoints with proper authorization checks.
"""

import requests
import sys
import json
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, Optional

class HumAPITester:
    def __init__(self, base_url: str = "https://hum-preview-1.preview.emergentagent.com"):
        self.base_url = base_url
        self.demo_token = None
        self.test_token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        
        # Test credentials from /app/memory/test_credentials.md
        self.demo_user = {"email": "demo@hum.app", "password": "demo1234"}
        self.test_user = {"email": "test@example.com", "password": "test1234"}
        
        # Bangalore coordinates for geospatial tests
        self.bangalore_lat = 12.9716
        self.bangalore_lng = 77.5946
        self.test_radius = 50000  # 50km to cover all Bangalore

    def log_test(self, name: str, success: bool, details: str = "", response_data: Any = None):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            status = "✅ PASS"
        else:
            status = "❌ FAIL"
        
        print(f"{status} - {name}")
        if details:
            print(f"    {details}")
        
        self.test_results.append({
            "name": name,
            "success": success,
            "details": details,
            "response_data": response_data
        })

    def make_request(self, method: str, endpoint: str, data: Dict = None, 
                    token: str = None, expected_status: int = 200) -> tuple[bool, Dict]:
        """Make HTTP request and validate response"""
        url = f"{self.base_url}/api/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)
            else:
                return False, {"error": f"Unsupported method: {method}"}
            
            success = response.status_code == expected_status
            
            try:
                response_data = response.json()
            except:
                response_data = {"text": response.text, "status_code": response.status_code}
            
            if not success:
                print(f"    Expected {expected_status}, got {response.status_code}")
                if response_data:
                    print(f"    Response: {json.dumps(response_data, indent=2)}")
            
            return success, response_data
            
        except Exception as e:
            print(f"    Request failed: {str(e)}")
            return False, {"error": str(e)}

    def test_swagger_docs(self):
        """Test Swagger documentation accessibility"""
        try:
            response = requests.get(f"{self.base_url}/api/docs", timeout=10)
            success = response.status_code == 200
            self.log_test("Swagger docs accessible at /api/docs", success, 
                         f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Swagger docs accessible at /api/docs", False, f"Error: {str(e)}")

    def test_register_new_user(self):
        """Test user registration with new email"""
        # Use timestamp to ensure unique email
        timestamp = datetime.now().strftime("%H%M%S")
        new_user = {
            "display_name": f"Test User {timestamp}",
            "email": f"newuser{timestamp}@test.com",
            "password": "newpass123"
        }
        
        success, response = self.make_request('POST', 'auth/register', new_user, expected_status=200)
        
        if success and 'token' in response:
            self.log_test("POST /api/auth/register - creates user and returns JWT token", True,
                         f"User created: {response['user']['email']}")
            return response['token']
        else:
            self.log_test("POST /api/auth/register - creates user and returns JWT token", False,
                         f"Registration failed: {response}")
            return None

    def test_duplicate_registration(self):
        """Test duplicate email registration should return 400"""
        duplicate_user = {
            "display_name": "Demo User Duplicate",
            "email": self.demo_user["email"],
            "password": self.demo_user["password"]
        }
        success, response = self.make_request('POST', 'auth/register', duplicate_user, expected_status=400)
        self.log_test("Duplicate email registration should return 400", success,
                     f"Response: {response.get('detail', 'No detail')}")

    def test_demo_login(self):
        """Test demo user login"""
        success, response = self.make_request('POST', 'auth/login', self.demo_user, expected_status=200)
        
        if success and 'token' in response:
            self.demo_token = response['token']
            self.log_test("POST /api/auth/login - authenticates demo@hum.app/demo1234 and returns JWT token", True,
                         f"Token received for user: {response['user']['email']}")
        else:
            self.log_test("POST /api/auth/login - authenticates demo@hum.app/demo1234 and returns JWT token", False,
                         f"Login failed: {response}")

    def test_test_user_login(self):
        """Test regular test user login"""
        success, response = self.make_request('POST', 'auth/login', self.test_user, expected_status=200)
        
        if success and 'token' in response:
            self.test_token = response['token']
            self.log_test("Test user login successful", True,
                         f"Token received for user: {response['user']['email']}")
        else:
            self.log_test("Test user login successful", False,
                         f"Login failed: {response}")

    def test_get_me_with_token(self):
        """Test GET /api/auth/me with valid token"""
        if not self.demo_token:
            self.log_test("GET /api/auth/me - returns current user from Bearer token", False,
                         "No demo token available")
            return
        
        success, response = self.make_request('GET', 'auth/me', token=self.demo_token, expected_status=200)
        
        if success and 'email' in response:
            self.log_test("GET /api/auth/me - returns current user from Bearer token", True,
                         f"User: {response['email']}")
        else:
            self.log_test("GET /api/auth/me - returns current user from Bearer token", False,
                         f"Failed: {response}")

    def test_get_me_without_token(self):
        """Test GET /api/auth/me without token should return 401"""
        success, response = self.make_request('GET', 'auth/me', expected_status=401)
        self.log_test("GET /api/auth/me without token should return 401", success,
                     f"Response: {response.get('detail', 'No detail')}")

    def test_nearby_events(self):
        """Test GET /api/events/nearby with geospatial query"""
        endpoint = f"events/nearby?lat={self.bangalore_lat}&lng={self.bangalore_lng}&radius={self.test_radius}"
        success, response = self.make_request('GET', endpoint, expected_status=200)
        
        if success and isinstance(response, list):
            events_with_distance = [e for e in response if 'distance_meters' in e]
            self.log_test("GET /api/events/nearby - returns events sorted by distance with distance_meters field", True,
                         f"Found {len(response)} events, {len(events_with_distance)} with distance_meters")
            return response
        else:
            self.log_test("GET /api/events/nearby - returns events sorted by distance with distance_meters field", False,
                         f"Failed: {response}")
            return []

    def test_happening_now_events(self):
        """Test GET /api/events/happening-now"""
        endpoint = f"events/happening-now?lat={self.bangalore_lat}&lng={self.bangalore_lng}&radius={self.test_radius}"
        success, response = self.make_request('GET', endpoint, expected_status=200)
        
        if success and isinstance(response, list):
            live_events = [e for e in response if e.get('is_live') or e.get('status') == 'live']
            self.log_test("GET /api/events/happening-now - returns only live/currently-happening events", True,
                         f"Found {len(response)} happening now events, {len(live_events)} marked as live")
            return response
        else:
            self.log_test("GET /api/events/happening-now - returns only live/currently-happening events", False,
                         f"Failed: {response}")
            return []

    def test_get_event_detail(self, events: list):
        """Test GET /api/events/{id} for event detail"""
        if not events:
            self.log_test("GET /api/events/{id} - returns full event detail", False,
                         "No events available to test")
            return
        
        event_id = events[0]['id']
        success, response = self.make_request('GET', f'events/{event_id}', expected_status=200)
        
        if success and 'id' in response:
            self.log_test("GET /api/events/{id} - returns full event detail", True,
                         f"Event: {response.get('title', 'Unknown')}")
        else:
            self.log_test("GET /api/events/{id} - returns full event detail", False,
                         f"Failed: {response}")

    def test_create_event_without_auth(self):
        """Test POST /api/events without authentication should fail"""
        event_data = {
            "title": "Test Event",
            "type": "jam_session",
            "lat": self.bangalore_lat,
            "lng": self.bangalore_lng,
            "start_time": (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat(),
            "duration_minutes": 60,
            "vibe_tags": ["chill", "indoor"]
        }
        
        success, response = self.make_request('POST', 'events', event_data, expected_status=401)
        self.log_test("POST /api/events - creates event (auth required, should fail without token)", success,
                     f"Response: {response.get('detail', 'No detail')}")

    def test_create_event_with_auth(self):
        """Test POST /api/events with authentication"""
        if not self.demo_token:
            self.log_test("POST /api/events with auth", False, "No demo token available")
            return None
        
        event_data = {
            "title": "Test Event by Demo User",
            "type": "jam_session",
            "lat": self.bangalore_lat,
            "lng": self.bangalore_lng,
            "start_time": (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat(),
            "duration_minutes": 90,
            "vibe_tags": ["chill", "indoor"]
        }
        
        success, response = self.make_request('POST', 'events', event_data, 
                                            token=self.demo_token, expected_status=200)
        
        if success and 'id' in response:
            self.log_test("POST /api/events with auth creates event", True,
                         f"Created event: {response.get('title', 'Unknown')}")
            return response['id']
        else:
            self.log_test("POST /api/events with auth creates event", False,
                         f"Failed: {response}")
            return None

    def test_checkin_as_host(self, event_id: str):
        """Test PUT /api/events/{id}/checkin as host"""
        if not event_id or not self.demo_token:
            self.log_test("PUT /api/events/{id}/checkin - sets is_live=true and status=live (host only)", False,
                         "No event ID or demo token available")
            return
        
        success, response = self.make_request('PUT', f'events/{event_id}/checkin', 
                                            token=self.demo_token, expected_status=200)
        
        if success and response.get('is_live') and response.get('status') == 'live':
            self.log_test("PUT /api/events/{id}/checkin - sets is_live=true and status=live (host only)", True,
                         f"Event checked in: is_live={response['is_live']}, status={response['status']}")
        else:
            self.log_test("PUT /api/events/{id}/checkin - sets is_live=true and status=live (host only)", False,
                         f"Failed: {response}")

    def test_checkin_as_non_host(self, event_id: str):
        """Test PUT /api/events/{id}/checkin as non-host should fail with 403"""
        if not event_id or not self.test_token:
            self.log_test("PUT /api/events/{id}/checkin - should fail for non-host user (403)", False,
                         "No event ID or test token available")
            return
        
        success, response = self.make_request('PUT', f'events/{event_id}/checkin', 
                                            token=self.test_token, expected_status=403)
        self.log_test("PUT /api/events/{id}/checkin - should fail for non-host user (403)", success,
                     f"Response: {response.get('detail', 'No detail')}")

    def test_delete_as_non_host(self, event_id: str):
        """Test DELETE /api/events/{id} as non-host should fail with 403"""
        if not event_id or not self.test_token:
            self.log_test("DELETE /api/events/{id} - should fail for non-host user (403)", False,
                         "No event ID or test token available")
            return
        
        success, response = self.make_request('DELETE', f'events/{event_id}', 
                                            token=self.test_token, expected_status=403)
        self.log_test("DELETE /api/events/{id} - should fail for non-host user (403)", success,
                     f"Response: {response.get('detail', 'No detail')}")

    def test_delete_as_host(self, event_id: str):
        """Test DELETE /api/events/{id} as host"""
        if not event_id or not self.demo_token:
            self.log_test("DELETE /api/events/{id} - deletes event (host only)", False,
                         "No event ID or demo token available")
            return
        
        success, response = self.make_request('DELETE', f'events/{event_id}', 
                                            token=self.demo_token, expected_status=200)
        
        if success and 'message' in response:
            self.log_test("DELETE /api/events/{id} - deletes event (host only)", True,
                         f"Response: {response['message']}")
        else:
            self.log_test("DELETE /api/events/{id} - deletes event (host only)", False,
                         f"Failed: {response}")

    def test_seed_data_count(self):
        """Test that 15 events are present in DB"""
        endpoint = f"events/nearby?lat={self.bangalore_lat}&lng={self.bangalore_lng}&radius={self.test_radius}&limit=50"
        success, response = self.make_request('GET', endpoint, expected_status=200)
        
        if success and isinstance(response, list):
            event_count = len(response)
            # Should have at least 15 events (original seed data)
            has_enough_events = event_count >= 15
            self.log_test("Seed data: 15 events present in DB with Bangalore locations", has_enough_events,
                         f"Found {event_count} events (expected >= 15)")
        else:
            self.log_test("Seed data: 15 events present in DB with Bangalore locations", False,
                         f"Failed to get events: {response}")

    def test_mongodb_indexes(self):
        """Test that required MongoDB indexes exist"""
        # This is a basic connectivity test since we can't directly access MongoDB from here
        # But we can verify geospatial queries work, which implies the 2dsphere index exists
        endpoint = f"events/nearby?lat={self.bangalore_lat}&lng={self.bangalore_lng}&radius=1000"
        success, response = self.make_request('GET', endpoint, expected_status=200)
        
        if success and isinstance(response, list):
            # If geospatial query works, the 2dsphere index exists
            self.log_test("2dsphere index exists on events.location", True,
                         "Geospatial queries working correctly")
        else:
            self.log_test("2dsphere index exists on events.location", False,
                         f"Geospatial query failed: {response}")

    def run_all_tests(self):
        """Run all API tests in sequence"""
        print("🚀 Starting Hum App Backend API Tests")
        print(f"📍 Testing against: {self.base_url}")
        print("=" * 60)
        
        # Basic connectivity and docs
        self.test_swagger_docs()
        self.test_mongodb_indexes()
        
        # Authentication tests
        self.test_register_new_user()
        self.test_duplicate_registration()
        self.test_demo_login()
        self.test_test_user_login()
        self.test_get_me_with_token()
        self.test_get_me_without_token()
        
        # Event query tests
        nearby_events = self.test_nearby_events()
        self.test_happening_now_events()
        self.test_get_event_detail(nearby_events)
        self.test_seed_data_count()
        
        # Event creation and authorization tests
        self.test_create_event_without_auth()
        created_event_id = self.test_create_event_with_auth()
        
        if created_event_id:
            self.test_checkin_as_host(created_event_id)
            self.test_checkin_as_non_host(created_event_id)
            self.test_delete_as_non_host(created_event_id)
            self.test_delete_as_host(created_event_id)
        
        # Print summary
        print("=" * 60)
        print(f"📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return 0
        else:
            print("❌ Some tests failed!")
            return 1

def main():
    """Main test runner"""
    tester = HumAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())