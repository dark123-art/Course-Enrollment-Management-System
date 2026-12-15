import { api } from '../api.js';
import { store } from '../store.js';
import { renderAlert, showToast } from '../utils.js';

export function renderAuthView(container, { initialMode = 'login', notice = null, onAuthSuccess }) {
  let mode = initialMode; // 'login' | 'register'
  let errorMsg = '';
  let errorCode = '';
  let submitting = false;

  function render() {
    container.innerHTML = `
      <div class="auth-layout">
        <section class="auth-hero">
          <div>
            <span class="auth-hero-tag">Full Stack Assignment &middot; FSD-23</span>
            <h1>Course Enrollment Management System</h1>
            <p>
              Role-based academic portal for instructors to publish courses with strict start-date
              deadlines and for students to discover, enroll, and track enrollment status.
            </p>
          </div>

          <div class="rule-callout">
            <strong>Critical Business Rule</strong>
            Enrollment is strictly rejected after a course&rsquo;s <code>startDate</code>. Both
            the UI and backend API enforce deadline and capacity checks against the database.
          </div>

          <ul class="auth-features">
            <li><strong>Students:</strong> Browse courses, enroll before deadlines, track status, and drop enrollments.</li>
            <li><strong>Instructors:</strong> Create, edit, and delete courses, and manage student rosters &amp; statuses.</li>
            <li><strong>Security:</strong> JWT authentication and role-based access control on every endpoint and view.</li>
          </ul>
        </section>

        <section class="card auth-card">
          <div class="auth-switcher" role="tablist">
            <button
              type="button"
              class="auth-switch-btn ${mode === 'login' ? 'active' : ''}"
              data-auth-mode="login"
            >
              Sign In
            </button>
            <button
              type="button"
              class="auth-switch-btn ${mode === 'register' ? 'active' : ''}"
              data-auth-mode="register"
            >
              Create Account
            </button>
          </div>

          <div id="auth-notice-area">
            ${notice ? renderAlert('warning', notice) : ''}
            ${errorMsg ? renderAlert('error', errorMsg, errorCode) : ''}
          </div>

          ${
            mode === 'login'
              ? `
            <form id="login-form" novalidate>
              <div class="form-group">
                <label class="form-label" for="login-email">Email Address</label>
                <input id="login-email" name="email" type="email" class="input" required placeholder="you@example.com" autocomplete="email" />
              </div>
              <div class="form-group">
                <label class="form-label" for="login-password">Password</label>
                <input id="login-password" name="password" type="password" class="input" required placeholder="Enter your password" autocomplete="current-password" />
              </div>
              <button type="submit" class="btn btn-navy btn-block" id="auth-submit-btn" ${submitting ? 'disabled' : ''}>
                ${submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <div class="demo-box">
              <div class="demo-box-title">Quick-fill seed credentials (if seeded on server):</div>
              <div class="demo-actions">
                <button type="button" class="btn btn-outline btn-sm" data-fill-role="STUDENT">
                  Fill Student
                </button>
                <button type="button" class="btn btn-outline btn-sm" data-fill-role="INSTRUCTOR">
                  Fill Instructor
                </button>
              </div>
            </div>
          `
              : `
            <form id="register-form" novalidate>
              <div class="form-group">
                <label class="form-label" for="reg-name">Full Name</label>
                <input id="reg-name" name="name" type="text" class="input" required minlength="2" maxlength="100" placeholder="e.g. Ananya Rao" autocomplete="name" />
              </div>
              <div class="form-group">
                <label class="form-label" for="reg-email">Email Address</label>
                <input id="reg-email" name="email" type="email" class="input" required placeholder="ananya@example.com" autocomplete="email" />
              </div>
              <div class="form-group">
                <label class="form-label" for="reg-password">Password</label>
                <input id="reg-password" name="password" type="password" class="input" required minlength="6" maxlength="128" placeholder="Minimum 6 characters" autocomplete="new-password" />
              </div>
              <div class="form-group">
                <span class="form-label">Select Role</span>
                <div class="role-selector">
                  <div class="role-option">
                    <input type="radio" id="role-student" name="role" value="STUDENT" checked />
                    <label for="role-student">
                      <span class="role-option-title">STUDENT</span>
                      <span class="role-option-desc">Browse &amp; enroll in courses</span>
                    </label>
                  </div>
                  <div class="role-option">
                    <input type="radio" id="role-instructor" name="role" value="INSTRUCTOR" />
                    <label for="role-instructor">
                      <span class="role-option-title">INSTRUCTOR</span>
                      <span class="role-option-desc">Create courses &amp; manage rosters</span>
                    </label>
                  </div>
                </div>
              </div>
              <button type="submit" class="btn btn-primary btn-block" id="auth-submit-btn" ${submitting ? 'disabled' : ''}>
                ${submitting ? 'Creating Account...' : 'Register & Continue'}
              </button>
            </form>
          `
          }
        </section>
      </div>
    `;

    container.querySelectorAll('[data-auth-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.getAttribute('data-auth-mode');
        errorMsg = '';
        errorCode = '';
        render();
      });
    });

    container.querySelectorAll('[data-fill-role]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const role = btn.getAttribute('data-fill-role');
        const emailInput = container.querySelector('#login-email');
        const passInput = container.querySelector('#login-password');
        if (emailInput && passInput) {
          emailInput.value =
            role === 'INSTRUCTOR' ? 'instructor@example.com' : 'student@example.com';
          passInput.value = 'Password123!';
          emailInput.focus();
        }
      });
    });

    const loginForm = container.querySelector('#login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = loginForm.email.value.trim();
        const password = loginForm.password.value;
        if (!email || !password) {
          errorMsg = 'Please enter both email and password.';
          errorCode = 'VALIDATION_ERROR';
          render();
          return;
        }
        submitting = true;
        errorMsg = '';
        errorCode = '';
        render();

        try {
          const res = await api.login({ email, password });
          const { user, token } = res.data;
          store.setSession(token, user);
          showToast(`Welcome back, ${user.name}!`, 'success');
          onAuthSuccess(user);
        } catch (err) {
          submitting = false;
          errorMsg = err.message;
          errorCode = err.code || '';
          render();
        }
      });
    }

    const registerForm = container.querySelector('#register-form');
    if (registerForm) {
      registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = registerForm.name.value.trim();
        const email = registerForm.email.value.trim();
        const password = registerForm.password.value;
        const role = registerForm.role.value;

        if (name.length < 2) {
          errorMsg = 'Name must be at least 2 characters.';
          errorCode = 'VALIDATION_ERROR';
          render();
          return;
        }
        if (password.length < 6) {
          errorMsg = 'Password must be at least 6 characters.';
          errorCode = 'VALIDATION_ERROR';
          render();
          return;
        }

        submitting = true;
        errorMsg = '';
        errorCode = '';
        render();

        try {
          const res = await api.register({ name, email, password, role });
          const { user, token } = res.data;
          store.setSession(token, user);
          showToast(`Account created as ${user.role}`, 'success');
          onAuthSuccess(user);
        } catch (err) {
          submitting = false;
          errorMsg = err.message;
          errorCode = err.code || '';
          render();
        }
      });
    }
  }

  render();
}
