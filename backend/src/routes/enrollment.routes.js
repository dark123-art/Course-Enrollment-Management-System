const express = require('express');
const enrollmentController = require('../controllers/enrollment.controller');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const {
  createEnrollmentSchema,
  updateEnrollmentStatusSchema,
} = require('../validators/enrollment.validator');

const router = express.Router();

// Protect all enrollment routes with JWT authentication
router.use(authenticate);

// Role-aware listing (STUDENT sees own enrollments; INSTRUCTOR sees enrollments for their courses)
router.get('/', enrollmentController.listEnrollments);

// STUDENT-only routes
router.post('/', authorizeRoles('STUDENT'), validateBody(createEnrollmentSchema), enrollmentController.enroll);
router.get('/my', authorizeRoles('STUDENT'), enrollmentController.getMyEnrollments);

// INSTRUCTOR-only route to inspect enrolled students for a specific course
router.get('/course/:courseId', authorizeRoles('INSTRUCTOR'), enrollmentController.getCourseEnrollments);

// Update enrollment status (STUDENT can drop own; INSTRUCTOR can manage own course enrollments)
router.patch(
  '/:id/status',
  authorizeRoles('STUDENT', 'INSTRUCTOR'),
  validateBody(updateEnrollmentStatusSchema),
  enrollmentController.updateEnrollmentStatus
);

module.exports = router;
