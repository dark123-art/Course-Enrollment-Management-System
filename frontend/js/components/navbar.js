import { api } from '../api.js';
import { getApiBaseUrl, LIVE_API_URL, LOCAL_API_URL, setApiBaseUrl } from '../config.js';
import { store } from '../store.js';
import { escapeHtml, showToast } from '../utils.js';
import { openModal } from './modal.js';

function getStatusLabel(status) {
  switch (status) {
    case 'online':
      return 'API Connected';
    case 'waking':
      return 'Waking API...';
    case 'offline':
      return 'API Offline';
    default:
      return 'Checking API...';
  }
}

export function openApiConfigModal(onReconnected) {
  const currentUrl = getApiBaseUrl();

  openModal({
    title: 'Backend API Connection',
    bodyHtml: `
      <p style="margin-top:0;color:var(--text-secondary);font-size:0.9rem;">
        Choose which Course Enrollment backend server this frontend connects to.
      </p>
      <div class="form-group">
        <label class="form-label" for="api-url-input">API Base URL</label>
        <input id="api-url-input" class="input mono" type="url" value="${escapeHtml(currentUrl)}" placeholder="https://..." />
        <span class="form-hint">Presets below update the URL; click Save &amp; Test to verify <code>/api/health</code>.</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
        <button type="button" class="btn btn-outline btn-sm" data-preset="${escapeHtml(LIVE_API_URL)}">
          Live Render Backend
        </button>
        <button type="button" class="btn btn-outline btn-sm" data-preset="${escapeHtml(LOCAL_API_URL)}">
          Localhost (:5000)
        </button>
      </div>
      <div id="api-modal-status"></div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-outline" id="api-cancel-btn">Cancel</button>
      <button type="button" class="btn btn-primary" id="api-save-btn">Save &amp; Test Connection</button>
    `,
    onMount(root, close) {
      const input = root.querySelector('#api-url-input');
      const statusEl = root.querySelector('#api-modal-status');
      const saveBtn = root.querySelector('#api-save-btn');
      const cancelBtn = root.querySelector('#api-cancel-btn');

      root.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          input.value = btn.getAttribute('data-preset');
        });
      });

      cancelBtn.addEventListener('click', close);

      saveBtn.addEventListener('click', async () => {
        const nextUrl = input.value.trim();
        if (!nextUrl) return;
        setApiBaseUrl(nextUrl);
        updateFooterApiInfo();
        saveBtn.disabled = true;
        saveBtn.textContent = 'Checking /api/health...';
        statusEl.innerHTML = `<div class="alert alert-info">Testing connection to ${escapeHtml(nextUrl)}/api/health...</div>`;

        try {
          const health = await api.checkHealth();
          statusEl.innerHTML = `<div class="alert alert-success">Connected! Database status: <strong>${escapeHtml(
            health.database
          )}</strong></div>`;
          showToast('API server connected successfully', 'success');
          if (typeof onReconnected === 'function') {
            onReconnected();
          }
          setTimeout(close, 700);
        } catch (err) {
          statusEl.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
        } finally {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save & Test Connection';
        }
      });
    },
  });
}

export function updateFooterApiInfo() {
  const el = document.getElementById('footer-api-info');
  if (el) {
    el.textContent = `API: ${getApiBaseUrl()}`;
  }
}

export function renderNavbar({ onLogout, onApiReconnected }) {
  const root = document.getElementById('navbar-root');
  if (!root) return;

  const { user, apiStatus } = store.state;
  const roleClass = user?.role === 'INSTRUCTOR' ? 'instructor' : '';

  root.innerHTML = `
    <nav class="navbar">
      <div class="container navbar-inner">
        <a href="#/" class="brand">
          <span class="brand-mark">CE</span>
          <span class="brand-text">
            <span class="brand-title">Course Enrollment System</span>
            <span class="brand-sub">FSD-23 &middot; Role-Based Portal</span>
          </span>
        </a>
        <div class="nav-right">
          <button type="button" class="health-pill" id="nav-api-btn" title="Configure or test backend API URL">
            <span class="health-dot ${escapeHtml(apiStatus)}"></span>
            <span>${escapeHtml(getStatusLabel(apiStatus))}</span>
          </button>
          ${
            user
              ? `
            <div class="user-chip">
              <span>${escapeHtml(user.name)}</span>
              <span class="role-tag ${roleClass}">${escapeHtml(user.role)}</span>
            </div>
            <button type="button" class="btn btn-ghost-light btn-sm" id="nav-logout-btn">Logout</button>
          `
              : ''
          }
        </div>
      </div>
    </nav>
  `;

  updateFooterApiInfo();

  const apiBtn = root.querySelector('#nav-api-btn');
  if (apiBtn) {
    apiBtn.addEventListener('click', () => openApiConfigModal(onApiReconnected));
  }

  const logoutBtn = root.querySelector('#nav-logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      store.clearSession();
      showToast('Signed out successfully', 'info');
      if (typeof onLogout === 'function') onLogout();
    });
  }
}
