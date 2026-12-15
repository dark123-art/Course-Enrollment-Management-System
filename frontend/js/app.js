import { api } from './api.js';
import { renderNavbar } from './components/navbar.js';
import { store } from './store.js';
import { renderAuthView } from './views/auth.js';
import { renderInstructorView } from './views/instructor.js';
import { renderStudentView } from './views/student.js';

const mainRoot = document.getElementById('main-root');

function navigate(hash) {
  if (window.location.hash !== hash) {
    window.location.hash = hash;
  } else {
    renderRoute();
  }
}

function getTargetRouteForRole(role) {
  return role === 'INSTRUCTOR' ? '#/instructor' : '#/student';
}

function renderNav() {
  renderNavbar({
    onLogout: () => navigate('#/login'),
    onApiReconnected: () => bootstrapSessionAndRender(),
  });
}

function renderRoute(pendingNotice = null) {
  const hash = window.location.hash || '#/';
  const { token, user } = store.state;
  const isAuthenticated = Boolean(token && user);

  renderNav();

  if (!isAuthenticated) {
    const mode = hash === '#/register' ? 'register' : 'login';
    const notice =
      pendingNotice ||
      (hash === '#/student' || hash === '#/instructor'
        ? 'Please sign in to access your dashboard.'
        : null);

    if (hash !== '#/login' && hash !== '#/register') {
      history.replaceState(null, '', '#/login');
    }

    renderAuthView(mainRoot, {
      initialMode: mode,
      notice,
      onAuthSuccess: (loggedInUser) => {
        navigate(getTargetRouteForRole(loggedInUser.role));
      },
    });
    return;
  }

  // Authenticated RBAC routing
  if (user.role === 'STUDENT') {
    const rbacNotice =
      hash === '#/instructor'
        ? 'Access denied: Instructor dashboard is restricted to INSTRUCTOR accounts.'
        : pendingNotice;
    if (hash !== '#/student') {
      history.replaceState(null, '', '#/student');
    }
    renderStudentView(mainRoot, { routeNotice: rbacNotice });
    return;
  }

  if (user.role === 'INSTRUCTOR') {
    const rbacNotice =
      hash === '#/student'
        ? 'Access denied: Student enrollment view is restricted to STUDENT accounts.'
        : pendingNotice;
    if (hash !== '#/instructor') {
      history.replaceState(null, '', '#/instructor');
    }
    renderInstructorView(mainRoot, { routeNotice: rbacNotice });
    return;
  }

  // Fallback for unknown role
  store.clearSession();
  navigate('#/login');
}

async function bootstrapSessionAndRender() {
  renderNav();

  // Check backend health in background so UI renders immediately
  api.checkHealth().catch(() => {});

  if (store.state.token) {
    mainRoot.innerHTML = `<div class="loading-box"><span class="spinner"></span><span>Verifying session...</span></div>`;
    try {
      const res = await api.getMe();
      if (res?.data?.user) {
        store.updateUser(res.data.user);
      }
    } catch (err) {
      if (err.status === 401) {
        store.clearSession();
        renderRoute('Your session expired. Please sign in again.');
        return;
      }
    }
  }

  renderRoute();
}

store.subscribe(() => {
  renderNav();
});

window.addEventListener('hashchange', () => renderRoute());

bootstrapSessionAndRender();
