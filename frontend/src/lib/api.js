const API_URL = process.env.REACT_APP_BACKEND_URL;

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
  getNearby: (lat, lng, radius = 10000, limit = 50) =>
    request(`/api/events/nearby?lat=${lat}&lng=${lng}&radius=${radius}&limit=${limit}`),
  getHappeningNow: (lat, lng, radius = 10000) =>
    request(`/api/events/happening-now?lat=${lat}&lng=${lng}&radius=${radius}`),
  getEvent: (id) => request(`/api/events/${id}`),
  createEvent: (data) =>
    request('/api/events', { method: 'POST', body: JSON.stringify(data) }),
  checkin: (id) =>
    request(`/api/events/${id}/checkin`, { method: 'PUT' }),
  deleteEvent: (id) =>
    request(`/api/events/${id}`, { method: 'DELETE' }),
};
