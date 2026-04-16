const API_URL = process.env.REACT_APP_BACKEND_URL;

function buildQuery(params) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value == null || value === '' || (Array.isArray(value) && value.length === 0)) return;
    query.set(key, Array.isArray(value) ? value.join(',') : String(value));
  });
  const queryString = query.toString();
  return queryString ? `?${queryString}` : '';
}

function getHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('hum_token');
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...getHeaders(), ...options.headers },
  });
  const data = await res.json();
  if (!res.ok) {
    const msg = typeof data.detail === 'string'
      ? data.detail
      : Array.isArray(data.detail)
        ? data.detail.map(e => e.msg || JSON.stringify(e)).join(', ')
        : 'Request failed';
    throw new Error(msg);
  }
  return data;
}

export const api = {
  login: (email, password) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (display_name, email, password) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify({ display_name, email, password }) }),
  getMe: () => request('/api/auth/me'),
  getNearby: (lat, lng, radius = 10000, limit = 50, filters = {}) =>
    request(`/api/events/nearby${buildQuery({ lat, lng, radius, limit, search: filters.search, event_type: filters.eventType, vibe_tags: filters.vibeTags })}`),
  getHappeningNow: (lat, lng, radius = 10000, filters = {}) =>
    request(`/api/events/happening-now${buildQuery({ lat, lng, radius, search: filters.search, event_type: filters.eventType, vibe_tags: filters.vibeTags })}`),
  getEvent: (id) => request(`/api/events/${id}`),
  createEvent: (data) =>
    request('/api/events', { method: 'POST', body: JSON.stringify(data) }),
  rsvpEvent: (id) =>
    request(`/api/events/${id}/rsvp`, { method: 'PUT' }),
  cancelRsvp: (id) =>
    request(`/api/events/${id}/rsvp`, { method: 'DELETE' }),
  checkin: (id) =>
    request(`/api/events/${id}/checkin`, { method: 'PUT' }),
  deleteEvent: (id) =>
    request(`/api/events/${id}`, { method: 'DELETE' }),

  // Ingestion (admin)
  ingestStats: () => request('/api/ingest/stats'),
  ingestListAccounts: (location) => request(`/api/ingest/accounts${buildQuery({ location })}`),
  ingestAddAccount: (handle, location) =>
    request('/api/ingest/add-account', { method: 'POST', body: JSON.stringify({ handle, location }) }),
  ingestDeleteAccount: (handle, location) =>
    request(`/api/ingest/accounts${buildQuery({ handle, location })}`, { method: 'DELETE' }),
  ingestScrape: (location) => request(`/api/ingest/scrape${buildQuery({ location })}`),
  ingestListPosts: (filters = {}) =>
    request(`/api/ingest/posts${buildQuery({ location: filters.location, category: filters.category, tags: filters.tags, account: filters.account, limit: filters.limit || 30 })}`),

  // Profiles
  getUserProfile: (userId) => request(`/api/users/${userId}`),
  getHostProfile: (handle) => request(`/api/hosts/${handle}`),
  getMyRSVPs: () => request('/api/users/me/rsvps'),
};
