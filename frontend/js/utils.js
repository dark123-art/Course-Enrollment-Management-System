export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateShort(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function toDateInputValue(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function toDateTimeLocalValue(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function getDeadlineCountdown(isoString) {
  if (!isoString) return '';
  const diffMs = new Date(isoString).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return '';
  if (diffMs <= 0) {
    const pastHours = Math.floor(Math.abs(diffMs) / (1000 * 60 * 60));
    const pastDays = Math.floor(pastHours / 24);
    if (pastDays >= 1) return `Ended ${pastDays}d ago`;
    if (pastHours >= 1) return `Ended ${pastHours}h ago`;
    return 'Deadline passed';
  }
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  if (days >= 1) return `${days}d ${hours % 24}h left`;
  const mins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
  if (hours >= 1) return `${hours}h ${mins % 60}m left`;
  return `${mins}m left`;
}

export function renderEnrollmentBadge(status) {
  switch (status) {
    case 'ENROLLED':
      return '<span class="badge badge-enrolled">ENROLLED</span>';
    case 'COMPLETED':
      return '<span class="badge badge-completed">COMPLETED</span>';
    case 'DROPPED':
      return '<span class="badge badge-dropped">DROPPED</span>';
    default:
      return `<span class="badge badge-neutral">${escapeHtml(status || 'UNKNOWN')}</span>`;
  }
}

export function showToast(message, type = 'info', duration = 4200) {
  const root = document.getElementById('toast-root');
  if (!root) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span>${escapeHtml(message)}</span>
    <button type="button" class="modal-close" style="color:#fff;font-size:1.1rem;padding:0 4px;" aria-label="Dismiss">&times;</button>
  `;

  const remove = () => {
    if (toast.parentElement) toast.remove();
  };

  toast.querySelector('button').addEventListener('click', remove);
  root.appendChild(toast);
  setTimeout(remove, duration);
}

export function renderAlert(type, message, code = '') {
  if (!message) return '';
  const codeBadge = code ? `<span class="alert-code">${escapeHtml(code)}</span>` : '';
  return `
    <div class="alert alert-${escapeHtml(type)}" role="alert">
      <div>${codeBadge}${escapeHtml(message)}</div>
    </div>
  `;
}
