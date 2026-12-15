import { escapeHtml } from '../utils.js';

let currentCleanup = null;

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  if (typeof currentCleanup === 'function') {
    currentCleanup();
    currentCleanup = null;
  }
  root.classList.add('hidden');
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '';
}

export function openModal({ title, bodyHtml, footerHtml = '', onMount = null }) {
  const root = document.getElementById('modal-root');
  if (!root) return;

  closeModal();

  root.innerHTML = `
    <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="modal-title-text">
      <div class="modal-header">
        <h2 id="modal-title-text" class="modal-title">${escapeHtml(title)}</h2>
        <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close modal">&times;</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
    </div>
  `;

  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');

  const closeBtn = root.querySelector('#modal-close-btn');
  closeBtn.addEventListener('click', closeModal);

  const onBackdropClick = (e) => {
    if (e.target === root) closeModal();
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') closeModal();
  };

  root.addEventListener('click', onBackdropClick);
  document.addEventListener('keydown', onKeyDown);

  let userCleanup = null;
  if (typeof onMount === 'function') {
    userCleanup = onMount(root, closeModal);
  }

  currentCleanup = () => {
    root.removeEventListener('click', onBackdropClick);
    document.removeEventListener('keydown', onKeyDown);
    if (typeof userCleanup === 'function') userCleanup();
  };
}
