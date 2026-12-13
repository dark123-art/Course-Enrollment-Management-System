const { z } = require('zod');

const createCourseSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'Course code must be at least 2 characters')
    .max(20, 'Course code must be at most 20 characters')
    .optional(),
  title: z
    .string({ required_error: 'Course title is required' })
    .trim()
    .min(3, 'Course title must be at least 3 characters')
    .max(150, 'Course title must be at most 150 characters'),
  description: z
    .string({ required_error: 'Course description is required' })
    .trim()
    .min(5, 'Course description must be at least 5 characters')
    .max(2000, 'Course description must be at most 2000 characters'),
  startDate: z.string({ required_error: 'startDate is required' }).trim().min(1, 'startDate is required'),
  capacity: z
    .number()
    .int('Capacity must be an integer')
    .positive('Capacity must be greater than 0')
    .max(10000, 'Capacity must be at most 10000')
    .nullable()
    .optional(),
});

const updateCourseSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(2, 'Course code must be at least 2 characters')
      .max(20, 'Course code must be at most 20 characters')
      .nullable()
      .optional(),
    title: z
      .string()
      .trim()
      .min(3, 'Course title must be at least 3 characters')
      .max(150, 'Course title must be at most 150 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .min(5, 'Course description must be at least 5 characters')
      .max(2000, 'Course description must be at most 2000 characters')
      .optional(),
    startDate: z.string().trim().min(1, 'startDate cannot be empty').optional(),
    capacity: z
      .number()
      .int('Capacity must be an integer')
      .positive('Capacity must be greater than 0')
      .max(10000, 'Capacity must be at most 10000')
      .nullable()
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

module.exports = {
  createCourseSchema,
  updateCourseSchema,
};
