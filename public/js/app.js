// ============================================
// app.js - Shared utilities for all pages
// ============================================

// API Helper
const API = {
  async get(url) {
    const res = await fetch(url, { credentials: 'include' });
    return res.json();
  },
  async post(url, data) {
    const isFormData = data instanceof FormData;
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: isFormData ? {} : { 'Content-Type': 'application/json' },
      body: isFormData ? data : JSON.stringify(data)
    });
    return res.json();
  },
  async put(url, data) {
    const isFormData = data instanceof FormData;
    const res = await fetch(url, {
      method: 'PUT',
      credentials: 'include',
      headers: isFormData ? {} : { 'Content-Type': 'application/json' },
      body: isFormData ? data : JSON.stringify(data)
    });
    return res.json();
  },
  async delete(url) {
    const res = await fetch(url, { method: 'DELETE', credentials: 'include' });
    return res.json();
  }
};

// Toast notifications
function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transition = 'opacity 0.3s'; setTimeout(() => toast.remove(), 300); }, 3500);
}

// Current user state
let currentUser = null;

async function getUser() {
  if (currentUser !== null) return currentUser;
  const data = await API.get('/api/auth/me');
  currentUser = data.loggedIn ? data.user : null;
  return currentUser;
}

// Format currency
function formatCurrency(amount) {
  return '₹' + Number(amount).toLocaleString('en-IN');
}

// Format date
function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-IN', { dateStyle: 'medium' });
}
function formatDateTime(dateStr) {
  return new Date(dateStr).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
}

// Countdown timer
function startCountdown(endTimeStr, elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;
  function update() {
    const diff = new Date(endTimeStr) - Date.now();
    if (diff <= 0) { el.textContent = 'Ended'; el.style.color = 'var(--text3)'; return; }
    const h = String(Math.floor(diff / 3600000)).padStart(2, '0');
    const m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
    const s = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
    el.textContent = `${h}:${m}:${s}`;
    setTimeout(update, 1000);
  }
  update();
}

// Render navbar based on user role
async function renderNavbar() {
  const nav = document.getElementById('main-nav');
  if (!nav) return;
  const user = await getUser();

  // Update notification badge
  if (user && user.role === 'user') {
    try {
      const { count } = await API.get('/api/user/notifications/count');
      if (count > 0) {
        const badge = document.getElementById('notif-badge');
        if (badge) { badge.textContent = count; badge.style.display = 'inline'; }
      }
    } catch (e) {}
  }
}

// Logout
async function logout() {
  await API.post('/api/auth/logout', {});
  currentUser = null;
  window.location.href = '/pages/login.html';
}

// Navigate to page
function goTo(path) {
  window.location.href = path;
}

// Image preview helper
function previewImage(inputEl, previewId) {
  const preview = document.getElementById(previewId);
  if (!preview) return;
  const file = inputEl.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => { preview.src = e.target.result; preview.style.display = 'block'; };
  reader.readAsDataURL(file);
}

// Auth guard - redirect if not logged in or wrong role
async function requireAuth(role) {
  const user = await getUser();
  if (!user) { window.location.href = '/pages/login.html'; return null; }
  if (role && user.role !== role) {
    if (user.role === 'admin') window.location.href = '/pages/admin-dashboard.html';
    else if (user.role === 'hod') window.location.href = '/pages/hod-dashboard.html';
    else window.location.href = '/pages/auctions.html';
    return null;
  }
  return user;
}

// Logo SVG (dummy - replace public/images/logo.svg)
const LOGO_SVG = `<svg width="38" height="38" viewBox="0 0 40 40" fill="none">
  <rect width="40" height="40" rx="8" fill="#E8872A"/>
  <path d="M8 28L20 10L32 28H8Z" fill="white" opacity="0.9"/>
  <circle cx="20" cy="22" r="5" fill="#1B3A6B"/>
  <rect x="17" y="28" width="6" height="4" rx="1" fill="white"/>
</svg>`;