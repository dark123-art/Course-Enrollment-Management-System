export const LIVE_API_URL = 'https://course-enrollment-springboot-6enj.onrender.com';
export const LOCAL_API_URL = 'http://localhost:8080';

const API_STORAGE_KEY = 'cems_api_base_url';

export function getApiBaseUrl() {
  const saved = localStorage.getItem(API_STORAGE_KEY);
  if (saved && saved.trim()) {
    return saved.trim().replace(/\/+$/, '');
  }
  return LIVE_API_URL;
}

export function setApiBaseUrl(url) {
  const cleaned = String(url || '').trim().replace(/\/+$/, '');
  if (!cleaned) {
    localStorage.removeItem(API_STORAGE_KEY);
    return LIVE_API_URL;
  }
  localStorage.setItem(API_STORAGE_KEY, cleaned);
  return cleaned;
}

export function resetApiBaseUrl() {
  localStorage.removeItem(API_STORAGE_KEY);
  return LIVE_API_URL;
}
