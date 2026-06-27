/**
 * SkillSwap frontend API client.
 * Wraps fetch() with the JSON API base URL, attaches the JWT access token,
 * and transparently refreshes it once on a 401 before giving up.
 */
const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? 'http://localhost:5000/api'
  : '/api';

const Auth = {
  getAccessToken() { return localStorage.getItem('ss_access_token'); },
  getRefreshToken() { return localStorage.getItem('ss_refresh_token'); },
  getUser() {
    const raw = localStorage.getItem('ss_user');
    return raw ? JSON.parse(raw) : null;
  },
  setSession({ user, accessToken, refreshToken }) {
    if (user) localStorage.setItem('ss_user', JSON.stringify(user));
    if (accessToken) localStorage.setItem('ss_access_token', accessToken);
    if (refreshToken) localStorage.setItem('ss_refresh_token', refreshToken);
  },
  clear() {
    localStorage.removeItem('ss_user');
    localStorage.removeItem('ss_access_token');
    localStorage.removeItem('ss_refresh_token');
  },
  isLoggedIn() { return Boolean(this.getAccessToken()); },
  requireLogin() {
    if (!this.isLoggedIn()) window.location.href = 'login.html';
  },
};

async function apiRequest(path, { method = 'GET', body, isForm = false, retry = true } = {}) {
  const headers = {};
  const token = Auth.getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!isForm) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && retry && Auth.getRefreshToken()) {
    const refreshed = await tryRefreshToken();
    if (refreshed) return apiRequest(path, { method, body, isForm, retry: false });
  }

  let data = null;
  try { data = await res.json(); } catch (e) { /* no body */ }

  if (!res.ok) {
    const message = (data && data.message) || `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.details = data;
    throw err;
  }
  return data;
}

async function tryRefreshToken() {
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: Auth.getRefreshToken() }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    Auth.setSession({ accessToken: data.accessToken });
    return true;
  } catch (e) {
    return false;
  }
}

const Api = {
  register: (payload) => apiRequest('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/auth/login', { method: 'POST', body: payload }),
  logout: () => apiRequest('/auth/logout', { method: 'POST', body: { refreshToken: Auth.getRefreshToken() } }),
  me: () => apiRequest('/auth/me'),

  getProfile: (id) => apiRequest(id ? `/users/${id}/profile` : '/users/me/profile'),
  updateProfile: (formData) => apiRequest('/users/me/profile', { method: 'PUT', body: formData, isForm: true }),
  addSkill: (payload) => apiRequest('/users/me/skills', { method: 'POST', body: payload }),
  removeSkill: (id) => apiRequest(`/users/me/skills/${id}`, { method: 'DELETE' }),

  listSkills: (category) => apiRequest(`/skills${category ? `?category=${encodeURIComponent(category)}` : ''}`),
  searchTeachers: (q) => apiRequest(`/skills/search?q=${encodeURIComponent(q)}`),
  teachersForSkill: (skillId) => apiRequest(`/skills/${skillId}/teachers`),

  createBooking: (payload) => apiRequest('/bookings', { method: 'POST', body: payload }),
  myBookings: (status) => apiRequest(`/bookings${status ? `?status=${status}` : ''}`),
  respondBooking: (id, action) => apiRequest(`/bookings/${id}/respond`, { method: 'PATCH', body: { action } }),
  completeBooking: (id) => apiRequest(`/bookings/${id}/complete`, { method: 'PATCH' }),
  cancelBooking: (id) => apiRequest(`/bookings/${id}/cancel`, { method: 'PATCH' }),

  creditHistory: () => apiRequest('/credits/history'),

  createReview: (payload) => apiRequest('/reviews', { method: 'POST', body: payload }),
  reviewsForUser: (userId) => apiRequest(`/reviews/user/${userId}`),
};

function showToast(message, isError = false) {
  const el = document.createElement('div');
  el.className = `toast${isError ? ' error' : ''}`;
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

function initials(name = '?') {
  return name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
}
