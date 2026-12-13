const { z } = require('zod');

const createEnrollmentSchema = z.object({
  courseId: z.coerce
    .number({ invalid_type_error: 'courseId must be a valid integer' })
    .int('courseId must be an integer')
    .positive('courseId must be a positive integer'),
});

const updateEnrollmentStatusSchema = z.object({
  status: z
    .string({ required_error: 'status is required' })
    .trim()
    .toUpperCase()
    .refine((val) => ['ENROLLED', 'DROPPED', 'COMPLETED'].includes(val), {
      message: 'status must be ENROLLED, DROPPED, or COMPLETED',
    }),
});

module.exports = {
  createEnrollmentSchema,
  updateEnrollmentStatusSchema,
};
