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
} from '../utils.js';

export function renderStudentView(container, { routeNotice = null } = {}) {
  const user = store.state.user;

  let activeTab = 'catalog'; // 'catalog' | 'enrollments'
  let courses = [];
  let myEnrollments = [];
  let loading = true;
  let banner = routeNotice ? { type: 'warning', message: routeNotice, code: 'ROLE_GUARD' } : null;

  let searchQuery = '';
  let statusFilter = 'all'; // 'all' | 'open' | 'closed'
  let busyCourseId = null;
  let busyEnrollmentId = null;

  async function loadData({ showSpinner = true } = {}) {
    if (showSpinner) {
      loading = true;
      render();
    }
    try {
      const [coursesRes, enrollmentsRes] = await Promise.all([
        api.listCourses(),
        api.getMyEnrollments(),
      ]);
      courses = coursesRes?.data?.courses || [];
      myEnrollments = enrollmentsRes?.data?.enrollments || [];
    } catch (err) {
      banner = { type: 'error', message: err.message, code: err.code };
    } finally {
      loading = false;
      render();
    }
  }

  async function handleEnroll(courseId) {
    busyCourseId = courseId;
    banner = null;
    render();
    try {
      const res = await api.enrollInCourse(courseId);
      const enrolledCourseTitle = res?.data?.enrollment?.course?.title || 'course';
      showToast(`Enrolled in ${enrolledCourseTitle}`, 'success');
      banner = {
        type: 'success',
        message: `Successfully enrolled in "${enrolledCourseTitle}".`,
      };
      await loadData({ showSpinner: false });
    } catch (err) {
      banner = { type: 'error', message: err.message, code: err.code };
      showToast(err.message, 'error');
    } finally {
      busyCourseId = null;
      render();
    }
  }

  async function handleDropEnrollment(enrollment) {
    const courseTitle = enrollment.course?.title || 'this course';
    openModal({
      title: 'Confirm Drop Enrollment',
      bodyHtml: `
        <p style="margin-top:0;">
          Are you sure you want to drop <strong>${escapeHtml(courseTitle)}</strong>?
        </p>
        <p style="margin-bottom:0;color:var(--text-secondary);font-size:0.88rem;">
          Your enrollment status will change to <strong>DROPPED</strong>. You can only re-enroll
          before the course start date (${escapeHtml(formatDateTime(enrollment.course?.startDate))}).
        </p>
      `,
      footerHtml: `
        <button type="button" class="btn btn-outline" id="drop-cancel">Cancel</button>
        <button type="button" class="btn btn-danger" id="drop-confirm">Drop Course</button>
      `,
      onMount(root, close) {
        root.querySelector('#drop-cancel').addEventListener('click', close);
        root.querySelector('#drop-confirm').addEventListener('click', async () => {
          close();
          busyEnrollmentId = enrollment.id;
          banner = null;
          render();
          try {
            await api.updateEnrollmentStatus(enrollment.id, 'DROPPED');
            showToast(`Dropped ${courseTitle}`, 'info');
            banner = { type: 'info', message: `Enrollment for "${courseTitle}" marked as DROPPED.` };
            await loadData({ showSpinner: false });
          } catch (err) {
            banner = { type: 'error', message: err.message, code: err.code };
            showToast(err.message, 'error');
          } finally {
            busyEnrollmentId = null;
            render();
          }
        });
      },
    });
  }

  async function openCourseDetailsModal(courseId) {
    openModal({
      title: 'Course Details',
      bodyHtml: `<div class="loading-box"><span class="spinner"></span><span>Fetching live course record...</span></div>`,
      footerHtml: `<button type="button" class="btn btn-outline" id="detail-close-btn">Close</button>`,
      onMount(root, close) {
        root.querySelector('#detail-close-btn').addEventListener('click', close);

        api
          .getCourse(courseId)
          .then((res) => {
            const c = res?.data?.course;
            if (!c) return;
            const body = root.querySelector('.modal-body');
            const isFull = c.capacity !== null && c.enrolledCount >= c.capacity;
            const myStatus = c.myEnrollment?.status;

            body.innerHTML = `
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
                ${c.code ? `<span class="badge-code">${escapeHtml(c.code)}</span>` : ''}
                ${
                  c.enrollmentOpen
                    ? '<span class="badge badge-open">Open for Enrollment</span>'
                    : '<span class="badge badge-closed">Closed (Start Date Passed)</span>'
                }
                ${myStatus ? renderEnrollmentBadge(myStatus) : ''}
              </div>
              <h3 style="margin:0 0 8px;color:var(--primary);">${escapeHtml(c.title)}</h3>
              <p style="margin:0 0 16px;color:var(--text-secondary);font-size:0.92rem;white-space:pre-line;">${escapeHtml(
                c.description
              )}</p>
              <div class="course-meta">
                <div class="meta-row">
                  <span class="meta-label">Instructor</span>
                  <span class="meta-val">${escapeHtml(c.instructor?.name || '—')} (${escapeHtml(
              c.instructor?.email || '—'
            )})</span>
                </div>
                <div class="meta-row">
                  <span class="meta-label">Start Date (Deadline)</span>
                  <span class="meta-val">${escapeHtml(formatDateTime(c.startDate))}</span>
                </div>
                <div class="meta-row">
                  <span class="meta-label">Deadline Status</span>
                  <span class="meta-val">${escapeHtml(getDeadlineCountdown(c.startDate))}</span>
                </div>
                <div class="meta-row">
                  <span class="meta-label">Seats Enrolled</span>
                  <span class="meta-val">${c.enrolledCount}${
              c.capacity !== null ? ` / ${c.capacity}` : ' (Unlimited)'
            }${isFull ? ' — FULL' : ''}</span>
                </div>
              </div>
              ${
                !c.enrollmentOpen
                  ? `
                <div class="alert alert-warning" style="margin-bottom:0;">
                  <div>
                    <strong>Deadline Passed:</strong> Enrollment is rejected after the course start date.
                    <div style="margin-top:8px;">
                      <button type="button" class="btn btn-outline btn-sm" id="test-deadline-btn">
                        Test Backend Rejection (POST /api/enrollments)
                      </button>
                    </div>
                  </div>
                </div>
                <div id="detail-api-result" style="margin-top:10px;"></div>
              `
                  : ''
              }
            `;

            const testBtn = body.querySelector('#test-deadline-btn');
            if (testBtn) {
              testBtn.addEventListener('click', async () => {
                const resEl = body.querySelector('#detail-api-result');
                testBtn.disabled = true;
                testBtn.textContent = 'Sending request...';
                try {
                  await api.enrollInCourse(c.id);
                } catch (err) {
                  resEl.innerHTML = renderAlert('error', err.message, err.code);
                } finally {
                  testBtn.disabled = false;
                  testBtn.textContent = 'Test Backend Rejection (POST /api/enrollments)';
                }
              });
            }
          })
          .catch((err) => {
            const body = root.querySelector('.modal-body');
            if (body) body.innerHTML = renderAlert('error', err.message, err.code);
          });
      },
    });
  }

  function getFilteredCourses() {
    const term = searchQuery.trim().toLowerCase();
    return courses.filter((c) => {
      if (statusFilter === 'open' && !c.enrollmentOpen) return false;
      if (statusFilter === 'closed' && c.enrollmentOpen) return false;
      if (!term) return true;
      return (
        c.title.toLowerCase().includes(term) ||
        c.description.toLowerCase().includes(term) ||
        (c.code && c.code.toLowerCase().includes(term)) ||
        (c.instructor?.name && c.instructor.name.toLowerCase().includes(term))
      );
    });
  }

  function renderCourseCard(course) {
    const myStatus = course.myEnrollment?.status || null;
    const isFull = course.capacity !== null && course.enrolledCount >= course.capacity;
    const canEnroll =
      course.enrollmentOpen &&
      !isFull &&
      myStatus !== 'ENROLLED' &&
      myStatus !== 'COMPLETED';
    const isBusy = busyCourseId === course.id;

    let actionBtnHtml = '';
    if (myStatus === 'ENROLLED') {
      actionBtnHtml = `<button type="button" class="btn btn-outline btn-sm" data-goto-enrollments>Enrolled &middot; View</button>`;
    } else if (myStatus === 'COMPLETED') {
      actionBtnHtml = `<button type="button" class="btn btn-outline btn-sm" disabled>Completed</button>`;
    } else if (!course.enrollmentOpen) {
      actionBtnHtml = `<button type="button" class="btn btn-outline btn-sm" disabled title="Enrollment is closed because startDate has passed">Enrollment Closed</button>`;
    } else if (isFull) {
      actionBtnHtml = `<button type="button" class="btn btn-outline btn-sm" disabled>Course Full</button>`;
    } else {
      actionBtnHtml = `
        <button type="button" class="btn btn-primary btn-sm" data-enroll-id="${course.id}" ${
        isBusy ? 'disabled' : ''
      }>
          ${isBusy ? 'Enrolling...' : myStatus === 'DROPPED' ? 'Re-enroll' : 'Enroll Now'}
        </button>
      `;
    }

    return `
      <article class="course-card ${course.enrollmentOpen ? '' : 'closed-card'}">
        <div>
          <div class="course-card-top">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              ${course.code ? `<span class="badge-code">${escapeHtml(course.code)}</span>` : ''}
              ${
                course.enrollmentOpen
                  ? '<span class="badge badge-open">Open</span>'
                  : '<span class="badge badge-closed">Closed (Past Start Date)</span>'
              }
            </div>
            ${myStatus ? renderEnrollmentBadge(myStatus) : ''}
          </div>

          <h3 class="course-title">${escapeHtml(course.title)}</h3>
          <p class="course-desc">${escapeHtml(course.description)}</p>
        </div>

        <div>
          <div class="course-meta">
            <div class="meta-row">
              <span class="meta-label">Instructor</span>
              <span class="meta-val">${escapeHtml(course.instructor?.name || '—')}</span>
            </div>
            <div class="meta-row">
              <span class="meta-label">Start Date / Deadline</span>
              <span class="meta-val">${escapeHtml(formatDateTime(course.startDate))}</span>
            </div>
            <div class="meta-row">
              <span class="meta-label">Window</span>
              <span class="meta-val" style="color:${
                course.enrollmentOpen ? 'var(--success)' : 'var(--danger)'
              };">${escapeHtml(getDeadlineCountdown(course.startDate))}</span>
            </div>
            <div class="meta-row">
              <span class="meta-label">Capacity</span>
              <span class="meta-val">${course.enrolledCount}${
      course.capacity !== null ? ` / ${course.capacity} seats` : ' enrolled (Unlimited)'
    }</span>
            </div>
          </div>

          <div class="course-actions">
            ${actionBtnHtml}
            <button type="button" class="btn btn-outline btn-sm" data-details-id="${course.id}">
              Details
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function renderCatalogTab() {
    const filtered = getFilteredCourses();

    return `
      <div class="toolbar">
        <div class="toolbar-group">
          <div class="search-input-wrap">
            <input
              type="search"
              id="student-search"
              class="input"
              placeholder="Search by title, code, description, or instructor..."
              value="${escapeHtml(searchQuery)}"
            />
          </div>
          <select id="student-filter" class="select" style="width:auto;min-width:190px;">
            <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>All Courses (${courses.length})</option>
            <option value="open" ${statusFilter === 'open' ? 'selected' : ''}>Open Only (${
      courses.filter((c) => c.enrollmentOpen).length
    })</option>
            <option value="closed" ${statusFilter === 'closed' ? 'selected' : ''}>Deadline Passed (${
      courses.filter((c) => !c.enrollmentOpen).length
    })</option>
          </select>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="student-refresh-btn">Refresh</button>
      </div>

      ${
        filtered.length === 0
          ? `
        <div class="empty-state">
          <h3>No matching courses found</h3>
          <p>Try clearing your search filter or check back once instructors publish new courses.</p>
          ${
            searchQuery || statusFilter !== 'all'
              ? '<button type="button" class="btn btn-outline btn-sm" id="clear-filters-btn">Clear Filters</button>'
              : ''
          }
        </div>
      `
          : `<div class="course-grid">${filtered.map(renderCourseCard).join('')}</div>`
      }
    `;
  }

  function renderEnrollmentsTab() {
    if (myEnrollments.length === 0) {
      return `
        <div class="empty-state">
          <h3>You have not enrolled in any courses yet</h3>
          <p>Browse available courses before their start date to enroll.</p>
          <button type="button" class="btn btn-primary btn-sm" id="empty-browse-btn">Browse Courses</button>
        </div>
      `;
    }

    return `
      <div class="toolbar" style="justify-content:flex-end;">
        <button type="button" class="btn btn-outline btn-sm" id="student-refresh-btn">Refresh Statuses</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Course</th>
              <th>Instructor</th>
              <th>Course Start Date</th>
              <th>Enrolled On</th>
              <th>Status</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${myEnrollments
              .map((enr) => {
                const course = enr.course || {};
                const startPassed = course.startDate
                  ? new Date(course.startDate).getTime() < Date.now()
                  : true;
                const busy = busyEnrollmentId === enr.id || busyCourseId === course.id;

                return `
                  <tr>
                    <td>
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        ${course.code ? `<span class="badge-code">${escapeHtml(course.code)}</span>` : ''}
                        <strong>${escapeHtml(course.title || 'Course')}</strong>
                      </div>
                    </td>
                    <td>
                      <div>${escapeHtml(course.instructor?.name || '—')}</div>
                      <div class="muted" style="font-size:0.78rem;">${escapeHtml(course.instructor?.email || '')}</div>
                    </td>
                    <td>
                      <div>${escapeHtml(formatDateTime(course.startDate))}</div>
                      <div style="font-size:0.76rem;color:${startPassed ? 'var(--danger)' : 'var(--success)'};">
                        ${escapeHtml(getDeadlineCountdown(course.startDate))}
                      </div>
                    </td>
                    <td>${escapeHtml(formatDateTime(enr.enrolledAt))}</td>
                    <td>${renderEnrollmentBadge(enr.status)}</td>
                    <td style="text-align:right;white-space:nowrap;">
                      ${
                        enr.status === 'ENROLLED'
                          ? `<button type="button" class="btn btn-danger-outline btn-sm" data-drop-id="${enr.id}" ${
                              busy ? 'disabled' : ''
                            }>${busy ? 'Updating...' : 'Drop'}</button>`
                          : enr.status === 'DROPPED' && !startPassed
                          ? `<button type="button" class="btn btn-primary btn-sm" data-enroll-id="${course.id}" ${
                              busy ? 'disabled' : ''
                            }>${busy ? 'Enrolling...' : 'Re-enroll'}</button>`
                          : '<span class="muted" style="font-size:0.8rem;">No actions</span>'
                      }
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function render() {
    const openCount = courses.filter((c) => c.enrollmentOpen).length;
    const activeEnrollCount = myEnrollments.filter((e) => e.status === 'ENROLLED').length;
    const completedCount = myEnrollments.filter((e) => e.status === 'COMPLETED').length;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Student Dashboard</h1>
          <p class="page-subtitle">
            Welcome, <strong>${escapeHtml(user.name)}</strong> &mdash; discover courses and track your enrollments.
          </p>
        </div>
      </div>

      ${banner ? renderAlert(banner.type, banner.message, banner.code) : ''}

      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Available Catalog</div>
          <div class="kpi-value">${courses.length}</div>
          <div class="kpi-hint">${openCount} open &middot; ${courses.length - openCount} closed</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Active Enrollments</div>
          <div class="kpi-value">${activeEnrollCount}</div>
          <div class="kpi-hint">Currently enrolled courses</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Completed Courses</div>
          <div class="kpi-value">${completedCount}</div>
          <div class="kpi-hint">${myEnrollments.length} total enrollment records</div>
        </div>
      </section>

      <div class="tabs" role="tablist">
        <button type="button" class="tab-btn ${activeTab === 'catalog' ? 'active' : ''}" data-tab="catalog">
          Available Courses <span class="tab-count">${courses.length}</span>
        </button>
        <button type="button" class="tab-btn ${activeTab === 'enrollments' ? 'active' : ''}" data-tab="enrollments">
          My Enrollments <span class="tab-count">${myEnrollments.length}</span>
        </button>
      </div>

      ${
        loading
          ? `<div class="loading-box"><span class="spinner"></span><span>Loading courses and enrollments from database...</span></div>`
          : activeTab === 'catalog'
          ? renderCatalogTab()
          : renderEnrollmentsTab()
      }
    `;

    // Attach event listeners
    container.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-tab');
        render();
      });
    });

    const searchInput = container.querySelector('#student-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const cursor = e.target.selectionStart;
        searchQuery = e.target.value;
        render();
        const nextInput = container.querySelector('#student-search');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(cursor, cursor);
        }
      });
    }

    const filterSelect = container.querySelector('#student-filter');
    if (filterSelect) {
      filterSelect.addEventListener('change', (e) => {
        statusFilter = e.target.value;
        render();
      });
    }

    const clearFiltersBtn = container.querySelector('#clear-filters-btn');
    if (clearFiltersBtn) {
      clearFiltersBtn.addEventListener('click', () => {
        searchQuery = '';
        statusFilter = 'all';
        render();
      });
    }

    const refreshBtn = container.querySelector('#student-refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => loadData({ showSpinner: true }));
    }

    const emptyBrowseBtn = container.querySelector('#empty-browse-btn');
    if (emptyBrowseBtn) {
      emptyBrowseBtn.addEventListener('click', () => {
        activeTab = 'catalog';
        render();
      });
    }

    container.querySelectorAll('[data-goto-enrollments]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = 'enrollments';
        render();
      });
    });

    container.querySelectorAll('[data-enroll-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        handleEnroll(Number(btn.getAttribute('data-enroll-id')));
      });
    });

    container.querySelectorAll('[data-details-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openCourseDetailsModal(Number(btn.getAttribute('data-details-id')));
      });
    });

    container.querySelectorAll('[data-drop-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-drop-id'));
        const enr = myEnrollments.find((item) => item.id === id);
        if (enr) handleDropEnrollment(enr);
      });
    });
  }

  loadData();
}
