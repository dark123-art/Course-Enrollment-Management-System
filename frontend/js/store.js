const TOKEN_KEY = 'cems_jwt_token';
const USER_KEY = 'cems_auth_user';

const listeners = new Set();

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const store = {
  state: {
    token: localStorage.getItem(TOKEN_KEY) || null,
    user: readStoredUser(),
    apiStatus: 'checking', // 'checking' | 'online' | 'waking' | 'offline'
    apiTimestamp: null,
  },

  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  notify() {
    listeners.forEach((fn) => fn(this.state));
  },

  setSession(token, user) {
    this.state.token = token;
    this.state.user = user;
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
    if (user) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_KEY);
    }
    this.notify();
  },

  updateUser(user) {
    this.state.user = user;
    if (user) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_KEY);
    }
    this.notify();
  },

  clearSession() {
    this.setSession(null, null);
  },

  setApiStatus(status, timestamp = null) {
    this.state.apiStatus = status;
    this.state.apiTimestamp = timestamp;
    this.notify();
  },
};
