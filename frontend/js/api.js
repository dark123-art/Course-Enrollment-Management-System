import { getApiBaseUrl } from './config.js';
import { store } from './store.js';

export class ApiError extends Error {
  constructor(message, status, code = 'API_ERROR', details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function formatErrorPayload(payload, status) {
  const errObj = payload?.error;
  const code = errObj?.code || `HTTP_${status}`;
  let message = errObj?.message || payload?.message || `Request failed (${status})`;

  if (Array.isArray(errObj?.details) && errObj.details.length > 0) {
    const detailText = errObj.details
      .map((d) => (d.field ? `${d.field}: ${d.message}` : d.message))
      .join(' | ');
    message = `${message} — ${detailText}`;
  }

  return new ApiError(message, status, code, errObj?.details || null);
}

async function request(path, options = {}) {
  const { method = 'GET', body = undefined, auth = true, timeoutMs = 45000 } = options;
  const baseUrl = getApiBaseUrl();
  const headers = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth && store.state.token) {
    headers.Authorization = `Bearer ${store.state.token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      throw new ApiError(
        'Request timed out. If using the Render free tier, the backend may still be waking up—please retry.',
        0,
        'TIMEOUT'
      );
    }
    throw new ApiError(
      `Unable to reach API server (${baseUrl}). Check your connection or API server URL.`,
      0,
      'NETWORK_ERROR'
    );
  }
  clearTimeout(timer);

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await response.json().catch(() => null);
  }

  if (!response.ok) {
    if (response.status === 401 && auth && store.state.token && !path.startsWith('/api/auth/login')) {
      store.clearSession();
    }
    throw formatErrorPayload(payload, response.status);
  }

  return payload;
}

export const api = {
  async checkHealth() {
    store.setApiStatus('checking');
    const wakingTimer = setTimeout(() => {
      if (store.state.apiStatus === 'checking') {
        store.setApiStatus('waking');
      }
    }, 2200);

    try {
      const res = await request('/api/health', { auth: false, timeoutMs: 55000 });
      clearTimeout(wakingTimer);
      store.setApiStatus('online', res?.timestamp || new Date().toISOString());
      return res;
    } catch (err) {
      clearTimeout(wakingTimer);
      store.setApiStatus('offline');
      throw err;
    }
  },

  register(data) {
    return request('/api/auth/register', { method: 'POST', body: data, auth: false });
  },

  login(data) {
    return request('/api/auth/login', { method: 'POST', body: data, auth: false });
  },

  getMe() {
    return request('/api/auth/me');
  },

  listCourses(params = {}) {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.openOnly) qs.set('openOnly', 'true');
    if (params.mine) qs.set('mine', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/courses${suffix}`);
  },

  getCourse(id) {
    return request(`/api/courses/${id}`);
  },

  createCourse(data) {
    return request('/api/courses', { method: 'POST', body: data });
  },

  updateCourse(id, data) {
    return request(`/api/courses/${id}`, { method: 'PATCH', body: data });
  },

  deleteCourse(id) {
    return request(`/api/courses/${id}`, { method: 'DELETE' });
  },

  enrollInCourse(courseId) {
    return request('/api/enrollments', { method: 'POST', body: { courseId: Number(courseId) } });
  },

  getMyEnrollments() {
    return request('/api/enrollments/my');
  },

  listEnrollments(filters = {}) {
    const qs = new URLSearchParams();
    if (filters.courseId) qs.set('courseId', String(filters.courseId));
    if (filters.status) qs.set('status', filters.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/enrollments${suffix}`);
  },

  getCourseEnrollments(courseId) {
    return request(`/api/courses/${courseId}/enrollments`);
  },

  updateEnrollmentStatus(enrollmentId, status) {
    return request(`/api/enrollments/${enrollmentId}/status`, {
      method: 'PATCH',
      body: { status },
    });
  },
};
