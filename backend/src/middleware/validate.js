const { AppError } = require('../utils/errors');

/**
 * Validates req.body against a Zod schema.
 *
 * @param {import('zod').ZodSchema} schema
 */
function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError('Request validation failed', 400, 'VALIDATION_ERROR', details));
    }
    req.body = result.data;
    return next();
  };
}

module.exports = { validateBody };
