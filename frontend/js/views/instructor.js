import { api } from '../api.js';
import { openModal } from '../components/modal.js';
import { store } from '../store.js';
import {
  escapeHtml,
  formatDateTime,
  getDeadlineCountdown,
  renderAlert,
  renderEnrollmentBadge,
  showToast,
  toDateInputValue,
  toDateTimeLocalValue,
} from '../utils.js';

export function renderInstructorView(container, { routeNotice = null } = {}) {
  const user = store.state.user;

  let activeTab = 'courses'; // 'courses' | 'enrollments' | 'catalog'
  let myCourses = [];
  let allCourses = [];
  let enrollments = [];
  let selectedCourseId = 'all'; // 'all' or numeric course id
  let selectedCourseMeta = null;
  let statusFilter = 'ALL';
  let searchQuery = '';
  let loading = true;
  let loadingEnrollments = false;
  let banner = routeNotice ? { type: 'warning', message: routeNotice, code: 'ROLE_GUARD' } : null;

  async function loadDashboard({ showSpinner = true } = {}) {
    if (showSpinner) {
      loading = true;
      render();
    }
    try {
      const [mineRes, allRes, enrollRes] = await Promise.all([
        api.listCourses({ mine: true }),
        api.listCourses(),
        selectedCourseId === 'all'
          ? api.listEnrollments()
          : api.getCourseEnrollments(selectedCourseId),
      ]);

      myCourses = mineRes?.data?.courses || [];
      allCourses = allRes?.data?.courses || [];

      if (selectedCourseId === 'all') {
        selectedCourseMeta = null;
        enrollments = enrollRes?.data?.enrollments || [];
      } else {
        selectedCourseMeta = enrollRes?.data?.course || null;
        enrollments = enrollRes?.data?.enrollments || [];
      }
    } catch (err) {
      banner = { type: 'error', message: err.message, code: err.code };
    } finally {
      loading = false;
      render();
    }
  }

  async function loadRosterForCourse(courseId) {
    selectedCourseId = courseId;
    loadingEnrollments = true;
    render();
    try {
      if (courseId === 'all') {
        const res = await api.listEnrollments();
        selectedCourseMeta = null;
        enrollments = res?.data?.enrollments || [];
      } else {
        const res = await api.getCourseEnrollments(courseId);
        selectedCourseMeta = res?.data?.course || null;
        enrollments = res?.data?.enrollments || [];
      }
    } catch (err) {
      banner = { type: 'error', message: err.message, code: err.code };
      showToast(err.message, 'error');
    } finally {
      loadingEnrollments = false;
      render();
    }
  }

  function openCourseFormModal(existingCourse = null) {
    const isEdit = Boolean(existingCourse);
    const defaultDate = existingCourse
      ? toDateInputValue(existingCourse.startDate)
      : toDateInputValue(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString());
    const defaultDateTime = existingCourse
      ? toDateTimeLocalValue(existingCourse.startDate)
      : toDateTimeLocalValue(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString());

    openModal({
      title: isEdit ? `Edit Course: ${existingCourse.title}` : 'Create New Course',
      bodyHtml: `
        <div id="course-form-error"></div>
        <form id="course-modal-form" novalidate>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="cf-code">Course Code (Optional)</label>
              <input
                id="cf-code"
                name="code"
                type="text"
                class="input mono"
                maxlength="20"
                placeholder="e.g. FSD201"
                value="${escapeHtml(existingCourse?.code || '')}"
              />
              <span class="form-hint">2&ndash;20 chars, auto-uppercased.</span>
            </div>
            <div class="form-group">
              <label class="form-label" for="cf-capacity">Seat Capacity (Optional)</label>
              <input
                id="cf-capacity"
                name="capacity"
                type="number"
                min="1"
                max="10000"
                class="input"
                placeholder="Unlimited"
                value="${
                  existingCourse?.capacity !== null && existingCourse?.capacity !== undefined
                    ? escapeHtml(existingCourse.capacity)
                    : ''
                }"
              />
              <span class="form-hint">Leave blank for unlimited seats.</span>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="cf-title">Course Title *</label>
            <input
              id="cf-title"
              name="title"
              type="text"
              class="input"
              required
              minlength="3"
              maxlength="150"
              placeholder="e.g. Distributed Backend Systems"
              value="${escapeHtml(existingCourse?.title || '')}"
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="cf-desc">Description *</label>
            <textarea
              id="cf-desc"
              name="description"
              class="textarea"
              required
              minlength="5"
              maxlength="2000"
              placeholder="Describe syllabus, prerequisites, and outcomes..."
            >${escapeHtml(existingCourse?.description || '')}</textarea>
          </div>

          <div class="form-group" style="margin-bottom:0;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <label class="form-label" for="cf-start-date">Course Start Date (Enrollment Deadline) *</label>
              <label style="font-size:0.78rem;color:var(--text-secondary);display:flex;align-items:center;gap:5px;cursor:pointer;">
                <input type="checkbox" id="cf-exact-time" />
                Use exact timestamp
              </label>
            </div>
            <input
              id="cf-start-date"
              type="date"
              class="input"
              value="${escapeHtml(defaultDate)}"
            />
            <input
              id="cf-start-datetime"
              type="datetime-local"
              class="input hidden"
              value="${escapeHtml(defaultDateTime)}"
            />
            <span class="form-hint">
              Date-only inputs stay open until 23:59:59 UTC on that date. Exact timestamps enforce down to the minute.
            </span>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-outline" id="cf-cancel">Cancel</button>
        <button type="submit" form="course-modal-form" class="btn btn-primary" id="cf-submit">
          ${isEdit ? 'Save Changes' : 'Create Course'}
        </button>
      `,
      onMount(root, close) {
        const form = root.querySelector('#course-modal-form');
        const errBox = root.querySelector('#course-form-error');
        const submitBtn = root.querySelector('#cf-submit');
        const exactToggle = root.querySelector('#cf-exact-time');
        const dateInput = root.querySelector('#cf-start-date');
        const dtInput = root.querySelector('#cf-start-datetime');

        exactToggle.addEventListener('change', () => {
          if (exactToggle.checked) {
            dateInput.classList.add('hidden');
            dtInput.classList.remove('hidden');
          } else {
            dtInput.classList.add('hidden');
            dateInput.classList.remove('hidden');
          }
        });

        root.querySelector('#cf-cancel').addEventListener('click', close);

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          errBox.innerHTML = '';

          const codeRaw = form.code.value.trim().toUpperCase();
          const title = form.title.value.trim();
          const description = form.description.value.trim();
          const capRaw = form.capacity.value.trim();

          let startDate = '';
          if (exactToggle.checked) {
            if (dtInput.value) {
              const parsed = new Date(dtInput.value);
              startDate = Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
            }
          } else {
            startDate = dateInput.value;
          }

          if (title.length < 3) {
            errBox.innerHTML = renderAlert('error', 'Course title must be at least 3 characters.');
            return;
          }
          if (description.length < 5) {
            errBox.innerHTML = renderAlert('error', 'Course description must be at least 5 characters.');
            return;
          }
          if (!startDate) {
            errBox.innerHTML = renderAlert('error', 'Please select a valid start date.');
            return;
          }

          const payload = { title, description, startDate };
          if (codeRaw) {
            payload.code = codeRaw;
          } else if (isEdit) {
            payload.code = null;
          }

          if (capRaw !== '') {
            const capNum = Number(capRaw);
            if (!Number.isInteger(capNum) || capNum <= 0) {
              errBox.innerHTML = renderAlert('error', 'Capacity must be a positive whole number.');
              return;
            }
            payload.capacity = capNum;
          } else if (isEdit) {
            payload.capacity = null;
          }

          submitBtn.disabled = true;
          submitBtn.textContent = isEdit ? 'Saving...' : 'Creating...';

          try {
            if (isEdit) {
              await api.updateCourse(existingCourse.id, payload);
              showToast(`Updated "${title}"`, 'success');
              banner = { type: 'success', message: `Course "${title}" updated.` };
            } else {
              await api.createCourse(payload);
              showToast(`Created "${title}"`, 'success');
              banner = { type: 'success', message: `Course "${title}" created.` };
            }
            close();
            await loadDashboard({ showSpinner: false });
          } catch (err) {
            errBox.innerHTML = renderAlert('error', err.message, err.code);
            submitBtn.disabled = false;
            submitBtn.textContent = isEdit ? 'Save Changes' : 'Create Course';
          }
        });
      },
    });
  }

  function openDeleteCourseModal(course) {
    openModal({
      title: 'Delete Course',
      bodyHtml: `
        <p style="margin-top:0;">
          Delete <strong>${escapeHtml(course.title)}</strong>${
        course.code ? ` (<span class="mono">${escapeHtml(course.code)}</span>)` : ''
      }?
        </p>
        <p style="margin-bottom:0;color:var(--danger);font-size:0.88rem;">
          This permanently removes the course and all ${course.enrolledCount} associated enrollment record(s) from the database.
        </p>
      `,
      footerHtml: `
        <button type="button" class="btn btn-outline" id="del-cancel">Cancel</button>
        <button type="button" class="btn btn-danger" id="del-confirm">Delete Course</button>
      `,
      onMount(root, close) {
        root.querySelector('#del-cancel').addEventListener('click', close);
        const confirmBtn = root.querySelector('#del-confirm');
        confirmBtn.addEventListener('click', async () => {
          confirmBtn.disabled = true;
          confirmBtn.textContent = 'Deleting...';
          try {
            await api.deleteCourse(course.id);
            if (String(selectedCourseId) === String(course.id)) {
              selectedCourseId = 'all';
            }
            close();
            showToast(`Deleted "${course.title}"`, 'info');
            banner = { type: 'info', message: `Course "${course.title}" was deleted.` };
            await loadDashboard({ showSpinner: false });
          } catch (err) {
            close();
            banner = { type: 'error', message: err.message, code: err.code };
            showToast(err.message, 'error');
            render();
          }
        });
      },
    });
  }

  async function handleStatusUpdate(enrollmentId, newStatus, selectEl, previousStatus) {
    selectEl.disabled = true;
    banner = null;
    try {
      await api.updateEnrollmentStatus(enrollmentId, newStatus);
      showToast(`Enrollment #${enrollmentId} updated to ${newStatus}`, 'success');
      await loadDashboard({ showSpinner: false });
    } catch (err) {
      selectEl.value = previousStatus;
      selectEl.disabled = false;
      banner = { type: 'error', message: err.message, code: err.code };
      showToast(err.message, 'error');
      render();
    }
  }

  function filterCoursesList(list) {
    const term = searchQuery.trim().toLowerCase();
    if (!term) return list;
    return list.filter(
      (c) =>
        c.title.toLowerCase().includes(term) ||
        c.description.toLowerCase().includes(term) ||
        (c.code && c.code.toLowerCase().includes(term))
    );
  }

  function renderCourseCard(course, owned) {
    return `
      <article class="course-card ${course.enrollmentOpen ? '' : 'closed-card'}">
        <div>
          <div class="course-card-top">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              ${course.code ? `<span class="badge-code">${escapeHtml(course.code)}</span>` : ''}
              ${
                course.enrollmentOpen
                  ? '<span class="badge badge-open">Enrollment Open</span>'
                  : '<span class="badge badge-closed">Closed (Past Start Date)</span>'
              }
            </div>
            ${owned ? '<span class="badge badge-neutral">Owner</span>' : ''}
          </div>

          <h3 class="course-title">${escapeHtml(course.title)}</h3>
          <p class="course-desc">${escapeHtml(course.description)}</p>
        </div>

        <div>
          <div class="course-meta">
            ${
              !owned
                ? `
              <div class="meta-row">
                <span class="meta-label">Instructor</span>
                <span class="meta-val">${escapeHtml(course.instructor?.name || '—')}</span>
              </div>
            `
                : ''
            }
            <div class="meta-row">
              <span class="meta-label">Start Date (Deadline)</span>
              <span class="meta-val">${escapeHtml(formatDateTime(course.startDate))}</span>
            </div>
            <div class="meta-row">
              <span class="meta-label">Window</span>
              <span class="meta-val" style="color:${
                course.enrollmentOpen ? 'var(--success)' : 'var(--danger)'
              };">${escapeHtml(getDeadlineCountdown(course.startDate))}</span>
            </div>
            <div class="meta-row">
              <span class="meta-label">Active Enrolled</span>
              <span class="meta-val">${course.enrolledCount}${
      course.capacity !== null ? ` / ${course.capacity} seats` : ' (Unlimited)'
    }</span>
            </div>
          </div>

          ${
            owned
              ? `
            <div class="course-actions">
              <button type="button" class="btn btn-primary btn-sm" data-roster-course="${course.id}">
                View Students
              </button>
              <button type="button" class="btn btn-outline btn-sm" data-edit-course="${course.id}">
                Edit
              </button>
              <button type="button" class="btn btn-danger-outline btn-sm" data-delete-course="${course.id}">
                Delete
              </button>
            </div>
          `
              : `<div class="muted" style="font-size:0.78rem;">Created by another instructor (read-only)</div>`
          }
        </div>
      </article>
    `;
  }

  function renderMyCoursesTab() {
    const filtered = filterCoursesList(myCourses);
    return `
      <div class="toolbar">
        <div class="toolbar-group">
          <div class="search-input-wrap">
            <input
              type="search"
              id="inst-search"
              class="input"
              placeholder="Search my courses..."
              value="${escapeHtml(searchQuery)}"
            />
          </div>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="inst-refresh-btn">Refresh</button>
      </div>

      ${
        filtered.length === 0
          ? `
        <div class="empty-state">
          <h3>${myCourses.length === 0 ? 'You have not created any courses yet' : 'No courses match your search'}</h3>
          <p>${
            myCourses.length === 0
              ? 'Create your first course with a startDate deadline to accept student enrollments.'
              : 'Try a different search term.'
          }</p>
          ${
            myCourses.length === 0
              ? '<button type="button" class="btn btn-primary btn-sm" id="empty-create-btn">+ Create First Course</button>'
              : ''
          }
        </div>
      `
          : `<div class="course-grid">${filtered.map((c) => renderCourseCard(c, true)).join('')}</div>`
      }
    `;
  }

  function renderEnrollmentsTab() {
    const filteredEnrollments = enrollments.filter((enr) => {
      if (statusFilter !== 'ALL' && enr.status !== statusFilter) return false;
      return true;
    });

    return `
      <div class="toolbar">
        <div class="toolbar-group">
          <select id="roster-course-select" class="select" style="max-width:340px;">
            <option value="all" ${selectedCourseId === 'all' ? 'selected' : ''}>
              All My Courses (${myCourses.length})
            </option>
            ${myCourses
              .map(
                (c) => `
              <option value="${c.id}" ${String(selectedCourseId) === String(c.id) ? 'selected' : ''}>
                ${c.code ? `[${escapeHtml(c.code)}] ` : ''}${escapeHtml(c.title)} (${c.enrolledCount} active)
              </option>
            `
              )
              .join('')}
          </select>

          <select id="roster-status-filter" class="select" style="width:auto;min-width:170px;">
            <option value="ALL" ${statusFilter === 'ALL' ? 'selected' : ''}>All Statuses (${enrollments.length})</option>
            <option value="ENROLLED" ${statusFilter === 'ENROLLED' ? 'selected' : ''}>ENROLLED</option>
            <option value="COMPLETED" ${statusFilter === 'COMPLETED' ? 'selected' : ''}>COMPLETED</option>
            <option value="DROPPED" ${statusFilter === 'DROPPED' ? 'selected' : ''}>DROPPED</option>
          </select>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="inst-refresh-btn">Refresh Roster</button>
      </div>

      ${
        selectedCourseMeta
          ? `
        <div class="alert alert-info">
          <div>
            <strong>${selectedCourseMeta.code ? `[${escapeHtml(selectedCourseMeta.code)}] ` : ''}${escapeHtml(
              selectedCourseMeta.title
            )}</strong>
            &mdash; Start Date: <strong>${escapeHtml(formatDateTime(selectedCourseMeta.startDate))}</strong>
            (${selectedCourseMeta.enrollmentOpen ? 'Enrollment Open' : 'Enrollment Closed'})
          </div>
        </div>
      `
          : ''
      }

      ${
        loadingEnrollments
          ? `<div class="loading-box"><span class="spinner"></span><span>Loading enrolled students...</span></div>`
          : filteredEnrollments.length === 0
          ? `
        <div class="empty-state">
          <h3>No student enrollments found</h3>
          <p>When students enroll in your courses before the start date, they will appear here.</p>
        </div>
      `
          : `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Student</th>
                ${selectedCourseId === 'all' ? '<th>Course</th>' : ''}
                <th>Enrolled On</th>
                <th>Status</th>
                <th>Update Status</th>
              </tr>
            </thead>
            <tbody>
              ${filteredEnrollments
                .map((enr) => {
                  const courseObj = enr.course || selectedCourseMeta || {};
                  return `
                    <tr>
                      <td>
                        <div style="font-weight:600;">${escapeHtml(enr.student?.name || 'Student')}</div>
                        <div class="muted" style="font-size:0.79rem;">${escapeHtml(enr.student?.email || '')}</div>
                      </td>
                      ${
                        selectedCourseId === 'all'
                          ? `
                        <td>
                          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                            ${courseObj.code ? `<span class="badge-code">${escapeHtml(courseObj.code)}</span>` : ''}
                            <span>${escapeHtml(courseObj.title || '—')}</span>
                          </div>
                        </td>
                      `
                          : ''
                      }
                      <td>${escapeHtml(formatDateTime(enr.enrolledAt))}</td>
                      <td>${renderEnrollmentBadge(enr.status)}</td>
                      <td>
                        <select
                          class="select"
                          style="width:auto;min-width:145px;padding:6px 10px;font-size:0.82rem;"
                          data-status-select="${enr.id}"
                          data-prev-status="${escapeHtml(enr.status)}"
                        >
                          <option value="ENROLLED" ${enr.status === 'ENROLLED' ? 'selected' : ''}>ENROLLED</option>
                          <option value="COMPLETED" ${enr.status === 'COMPLETED' ? 'selected' : ''}>COMPLETED</option>
                          <option value="DROPPED" ${enr.status === 'DROPPED' ? 'selected' : ''}>DROPPED</option>
                        </select>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `
      }
    `;
  }

  function renderCatalogTab() {
    const filtered = filterCoursesList(allCourses);
    return `
      <div class="toolbar">
        <div class="toolbar-group">
          <div class="search-input-wrap">
            <input
              type="search"
              id="inst-search"
              class="input"
              placeholder="Search all platform courses..."
              value="${escapeHtml(searchQuery)}"
            />
          </div>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="inst-refresh-btn">Refresh</button>
      </div>
      ${
        filtered.length === 0
          ? `<div class="empty-state"><h3>No courses found</h3><p>No courses match your search.</p></div>`
          : `<div class="course-grid">${filtered
              .map((c) => renderCourseCard(c, c.instructor?.id === user.id))
              .join('')}</div>`
      }
    `;
  }

  function render() {
    const openMine = myCourses.filter((c) => c.enrollmentOpen).length;
    const totalActiveStudents = myCourses.reduce((sum, c) => sum + (c.enrolledCount || 0), 0);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Instructor Dashboard</h1>
          <p class="page-subtitle">
            Welcome, <strong>${escapeHtml(user.name)}</strong> &mdash; create courses, enforce start dates, and manage student enrollments.
          </p>
        </div>
        <button type="button" class="btn btn-primary" id="create-course-btn">+ Create Course</button>
      </div>

      ${banner ? renderAlert(banner.type, banner.message, banner.code) : ''}

      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">My Courses</div>
          <div class="kpi-value">${myCourses.length}</div>
          <div class="kpi-hint">${openMine} open &middot; ${myCourses.length - openMine} past deadline</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Active Enrollments</div>
          <div class="kpi-value">${totalActiveStudents}</div>
          <div class="kpi-hint">Across your courses</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Platform Catalog</div>
          <div class="kpi-value">${allCourses.length}</div>
          <div class="kpi-hint">Total courses in database</div>
        </div>
      </section>

      <div class="tabs" role="tablist">
        <button type="button" class="tab-btn ${activeTab === 'courses' ? 'active' : ''}" data-tab="courses">
          My Courses <span class="tab-count">${myCourses.length}</span>
        </button>
        <button type="button" class="tab-btn ${activeTab === 'enrollments' ? 'active' : ''}" data-tab="enrollments">
          Enrolled Students <span class="tab-count">${enrollments.length}</span>
        </button>
        <button type="button" class="tab-btn ${activeTab === 'catalog' ? 'active' : ''}" data-tab="catalog">
          All Courses <span class="tab-count">${allCourses.length}</span>
        </button>
      </div>

      ${
        loading
          ? `<div class="loading-box"><span class="spinner"></span><span>Loading instructor dashboard...</span></div>`
          : activeTab === 'courses'
          ? renderMyCoursesTab()
          : activeTab === 'enrollments'
          ? renderEnrollmentsTab()
          : renderCatalogTab()
      }
    `;

    container.querySelector('#create-course-btn')?.addEventListener('click', () => openCourseFormModal());
    container.querySelector('#empty-create-btn')?.addEventListener('click', () => openCourseFormModal());

    container.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-tab');
        render();
      });
    });

    const searchInput = container.querySelector('#inst-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const cursor = e.target.selectionStart;
        searchQuery = e.target.value;
        render();
        const nextInput = container.querySelector('#inst-search');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(cursor, cursor);
        }
      });
    }

    container.querySelector('#inst-refresh-btn')?.addEventListener('click', () => {
      loadDashboard({ showSpinner: true });
    });

    container.querySelectorAll('[data-edit-course]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-edit-course'));
        const course = myCourses.find((c) => c.id === id);
        if (course) openCourseFormModal(course);
      });
    });

    container.querySelectorAll('[data-delete-course]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-delete-course'));
        const course = myCourses.find((c) => c.id === id);
        if (course) openDeleteCourseModal(course);
      });
    });

    container.querySelectorAll('[data-roster-course]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-roster-course'));
        activeTab = 'enrollments';
        loadRosterForCourse(String(id));
      });
    });

    container.querySelector('#roster-course-select')?.addEventListener('change', (e) => {
      loadRosterForCourse(e.target.value);
    });

    container.querySelector('#roster-status-filter')?.addEventListener('change', (e) => {
      statusFilter = e.target.value;
      render();
    });

    container.querySelectorAll('[data-status-select]').forEach((selectEl) => {
      selectEl.addEventListener('change', (e) => {
        const enrollmentId = Number(selectEl.getAttribute('data-status-select'));
        const prev = selectEl.getAttribute('data-prev-status');
        handleStatusUpdate(enrollmentId, e.target.value, selectEl, prev);
      });
    });
  }

  loadDashboard();
}
