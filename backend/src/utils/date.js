const { AppError } = require('./errors');

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a course startDate input into a valid Date.
 * Date-only inputs (YYYY-MM-DD) are normalized to the end of that calendar day (23:59:59.999 UTC)
 * so enrollment remains allowed on the start date itself and is strictly rejected after it passes.
 * Full ISO-8601 timestamps are preserved as exact instants.
 *
 * @param {string|Date} value
 * @returns {Date}
 */
function parseCourseStartDate(value) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new AppError('Invalid startDate format', 400, 'VALIDATION_ERROR');
    }
    return value;
  }

  if (typeof value !== 'string' || !value.trim()) {
    throw new AppError('startDate is required', 400, 'VALIDATION_ERROR');
  }

  const trimmed = value.trim();
  const parsed = DATE_ONLY_REGEX.test(trimmed)
    ? new Date(`${trimmed}T23:59:59.999Z`)
    : new Date(trimmed);

  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(
      'Invalid startDate format. Provide an ISO-8601 date or datetime (e.g., 2026-12-31 or 2026-12-31T09:00:00Z).',
      400,
      'VALIDATION_ERROR'
    );
  }

  return parsed;
}

/**
 * Checks whether enrollment is still open given a course's startDate.
 * Critical Business Rule: Enrollment must NOT be allowed after the course start date.
 *
 * @param {Date|string} startDate
 * @param {Date} [referenceDate=new Date()]
 * @returns {boolean}
 */
function isEnrollmentOpen(startDate, referenceDate = new Date()) {
  const start = startDate instanceof Date ? startDate : new Date(startDate);
  return referenceDate.getTime() <= start.getTime();
}

module.exports = {
  parseCourseStartDate,
  isEnrollmentOpen,
};
